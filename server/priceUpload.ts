/**
 * priceUpload.ts
 * Express routes for uploading Sysco / PFG CSV or PDF price files.
 *
 * POST /api/prices/upload-preview  — parse file, return matched rows (no DB writes)
 * POST /api/prices/upload-confirm  — commit the confirmed rows to priceEntries
 */
import type { Express } from "express";
import multer from "multer";
import * as XLSX from "xlsx";
import { getRestaurantBySlug, getAllVendors, getItemsByRestaurant, upsertPriceEntry } from "./db";
import { invokeLLM } from "./_core/llm";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 }, // 20 MB
});

// ─── helpers ──────────────────────────────────────────────────────────────────

function normalise(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Very simple token-overlap score (0–1) */
function tokenScore(a: string, b: string): number {
  const ta = new Set(normalise(a).split(" ").filter(Boolean));
  const tb = new Set(normalise(b).split(" ").filter(Boolean));
  if (!ta.size || !tb.size) return 0;
  let overlap = 0;
  for (const t of Array.from(ta)) if (tb.has(t)) overlap++;
  return overlap / Math.max(ta.size, tb.size);
}

interface DbItem { id: number; name: string; }

function bestMatch(
  raw: string,
  dbItems: DbItem[],
): { item: DbItem; score: number } | null {
  let best: { item: DbItem; score: number } | null = null;
  for (const item of dbItems) {
    const score = tokenScore(raw, item.name);
    if (!best || score > best.score) best = { item, score };
  }
  return best && best.score >= 0.25 ? best : null;
}

/** Parse CSV/TSV text into rows of {header: value} */
function parseCsvText(text: string): Record<string, string>[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return [];
  // Detect delimiter: tab or comma
  const delim = lines[0].includes("\t") ? "\t" : ",";
  const headers = lines[0].split(delim).map((h) => h.trim().replace(/^"|"$/g, ""));
  const rows: Record<string, string>[] = [];
  for (let i = 1; i < lines.length; i++) {
    const vals = lines[i].split(delim).map((v) => v.trim().replace(/^"|"$/g, ""));
    const row: Record<string, string> = {};
    headers.forEach((h, idx) => { row[h] = vals[idx] ?? ""; });
    rows.push(row);
  }
  return rows;
}

/** Find the best column name for a given purpose */
function detectCol(keys: string[], candidates: string[]): string | undefined {
  for (const c of candidates) {
    const found = keys.find((k) => k.toLowerCase().includes(c.toLowerCase()));
    if (found) return found;
  }
  return undefined;
}

interface ParsedRow {
  rawName: string;
  rawPrice: string;
  rawUnit: string;
  rawSuPC?: string;   // Sysco product code
  rawItemCode?: string;
  price: number | null;
}

/** Extract rows from a flat array of {header: value} records */
function extractRows(rows: Record<string, string>[]): ParsedRow[] {
  if (!rows.length) return [];
  const keys = Object.keys(rows[0]);

  // Name column
  const nameCol = detectCol(keys, [
    "product description", "description", "item description",
    "product name", "item name", "name", "product", "item",
  ]) ?? keys[0];

  // Price column — prefer "unit price", "case price", "price"
  const priceCol = detectCol(keys, [
    "unit price", "case price", "each price", "price per case",
    "net price", "your price", "price", "cost", "amount",
  ]);

  // Unit column
  const unitCol = detectCol(keys, ["pack size", "unit", "uom", "pack", "size"]);

  // Sysco/PFG product code
  const supcCol = detectCol(keys, ["supc", "product code", "item code", "item #", "item number", "sku", "code"]);

  const result: ParsedRow[] = [];
  for (const row of rows) {
    const rawName = (row[nameCol] ?? "").trim();
    if (!rawName) continue;
    const rawPriceStr = priceCol ? (row[priceCol] ?? "") : "";
    const rawUnit = unitCol ? (row[unitCol] ?? "") : "";
    const rawSuPC = supcCol ? (row[supcCol] ?? "") : undefined;

    // Clean price: remove $, commas, spaces
    const cleaned = rawPriceStr.replace(/[$,\s]/g, "");
    const price = cleaned ? parseFloat(cleaned) : null;

    result.push({
      rawName,
      rawPrice: rawPriceStr,
      rawUnit,
      rawSuPC,
      price: price && price > 0 ? price : null,
    });
  }
  return result;
}

// ─── LLM fallback for ambiguous rows ──────────────────────────────────────────

async function llmMatchRows(
  unmatched: Array<{ rawName: string; price: number }>,
  dbItems: DbItem[],
): Promise<Array<{ rawName: string; matchedName: string; itemId: number; price: number }>> {
  if (!unmatched.length) return [];
  const itemList = dbItems.map((i) => i.name).slice(0, 300).join("\n");
  const inputList = unmatched.map((u) => `${u.rawName} | $${u.price.toFixed(2)}`).join("\n");

  const prompt = `You are matching vendor price list items to a restaurant's master item database.

MASTER ITEM LIST (one per line):
${itemList}

VENDOR ITEMS TO MATCH (format: "Vendor Name | Price"):
${inputList}

For each vendor item, find the best matching master item name (exact or closest semantic match).
Return a JSON array. Each element must have:
  "rawName": the original vendor item name (exact string from input)
  "matchedName": the best matching master item name, or null if no reasonable match exists
  "price": the price as a number

Only include items where you are reasonably confident (>60%) of the match. Omit items with no good match.`;

  try {
    const response = await invokeLLM({
      messages: [
        { role: "system", content: "You are a helpful assistant that matches vendor product names to a restaurant item database. Respond with valid JSON only." },
        { role: "user", content: prompt },
      ],
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "matched_items",
          strict: true,
          schema: {
            type: "object",
            properties: {
              matches: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    rawName: { type: "string" },
                    matchedName: { type: ["string", "null"] },
                    price: { type: "number" },
                  },
                  required: ["rawName", "matchedName", "price"],
                  additionalProperties: false,
                },
              },
            },
            required: ["matches"],
            additionalProperties: false,
          },
        },
      },
    });

    const content = response.choices?.[0]?.message?.content ?? "";
    const parsed = JSON.parse(typeof content === "string" ? content : JSON.stringify(content));
    const matches: Array<{ rawName: string; matchedName: string | null; price: number }> = parsed.matches ?? [];

    const result: Array<{ rawName: string; matchedName: string; itemId: number; price: number }> = [];
    for (const m of matches) {
      if (!m.matchedName) continue;
      const mn = m.matchedName;
      if (!mn) continue;
      const dbItem = dbItems.find((i) => i.name.toLowerCase() === mn.toLowerCase());
      if (dbItem) result.push({ rawName: m.rawName, matchedName: mn, itemId: dbItem.id, price: m.price });
    }
    return result;
  } catch {
    return [];
  }
}

// ─── Route registration ────────────────────────────────────────────────────────

export function registerPriceUploadRoutes(app: Express) {
  /**
   * POST /api/prices/upload-preview
   * Body: multipart/form-data  { file, restaurantSlug, vendorId, weekOf }
   * Returns: { matched: MatchedRow[], unmatched: string[], totalRows: number }
   */
  app.post("/api/prices/upload-preview", upload.single("file"), async (req, res) => {
    try {
      if (!req.file) return res.status(400).json({ error: "No file provided" });

      const restaurantSlug: string = req.body?.restaurantSlug || "sangrias";
      const vendorId: number = parseInt(req.body?.vendorId || "0");
      const weekOf: string = req.body?.weekOf || new Date().toISOString();

      if (!vendorId) return res.status(400).json({ error: "vendorId is required" });

      // ── 1. Resolve restaurant & items ──────────────────────────────────────
      const restaurant = await getRestaurantBySlug(restaurantSlug);
      if (!restaurant) return res.status(404).json({ error: "Restaurant not found" });

      const dbItems = await getItemsByRestaurant(restaurant.id);
      if (!dbItems.length) return res.status(400).json({ error: "No items found for restaurant" });

      // ── 2. Parse file ──────────────────────────────────────────────────────
      const fileName = req.file.originalname || "upload";
      const ext = fileName.toLowerCase().split(".").pop();

      let parsedRows: ParsedRow[] = [];

      if (ext === "pdf") {
        // PDF: extract text then parse as structured text
        let pdfText = "";
        try {
          const pdfParseModule = await import("pdf-parse");
          const pdfParse = (pdfParseModule as any).default || pdfParseModule;
          const pdfData = await pdfParse(req.file.buffer);
          pdfText = pdfData.text;
        } catch {
          return res.status(400).json({ error: "Could not extract text from PDF. Please try a CSV export instead." });
        }
        if (!pdfText.trim()) {
          return res.status(400).json({ error: "PDF appears to be empty or image-only. Please use a CSV export." });
        }

        // Try to parse PDF text as CSV/TSV first
        const csvRows = parseCsvText(pdfText);
        if (csvRows.length > 0) {
          parsedRows = extractRows(csvRows);
        } else {
          // Fall back: parse line-by-line looking for "name  price" patterns
          const lines = pdfText.split(/\r?\n/).filter((l) => l.trim().length > 3);
          for (const line of lines) {
            // Match: anything followed by a dollar amount
            const m = line.match(/^(.+?)\s+\$?([\d,]+\.\d{2})\s*(?:\/(.+))?$/);
            if (m) {
              const rawName = m[1].trim();
              const rawPriceStr = m[2];
              const rawUnit = m[3]?.trim() ?? "";
              const price = parseFloat(rawPriceStr.replace(/,/g, ""));
              if (rawName && price > 0) {
                parsedRows.push({ rawName, rawPrice: rawPriceStr, rawUnit, price });
              }
            }
          }
        }
      } else if (ext === "csv" || ext === "txt" || ext === "tsv") {
        const text = req.file.buffer.toString("utf-8");
        const rows = parseCsvText(text);
        parsedRows = extractRows(rows);
      } else {
        // Excel
        const workbook = XLSX.read(req.file.buffer, { type: "buffer" });
        const sheetName = workbook.SheetNames[0];
        if (!sheetName) return res.status(400).json({ error: "No sheets found in workbook" });
        const sheet = workbook.Sheets[sheetName];
        const rows = XLSX.utils.sheet_to_json(sheet, { defval: "" }) as Record<string, string>[];
        parsedRows = extractRows(rows);
      }

      if (!parsedRows.length) {
        return res.status(400).json({ error: "No data rows could be parsed from the file. Please check the file format." });
      }

      // ── 3. Fuzzy-match each row to DB items ────────────────────────────────
      type MatchedRow = {
        rawName: string;
        rawPrice: string;
        rawUnit: string;
        rawSuPC?: string;
        price: number;
        itemId: number;
        itemName: string;
        matchScore: number;
        matchMethod: "exact" | "fuzzy" | "llm";
        selected: boolean;
      };

      const matched: MatchedRow[] = [];
      const needsLLM: Array<{ rawName: string; price: number; rawUnit: string; rawPrice: string; rawSuPC?: string }> = [];
      const unmatched: string[] = [];

      for (const row of parsedRows) {
        if (!row.price) continue; // skip rows with no price

        // Exact name match first
        const exactItem = dbItems.find(
          (i) => normalise(i.name) === normalise(row.rawName)
        );
        if (exactItem) {
          matched.push({
            rawName: row.rawName,
            rawPrice: row.rawPrice,
            rawUnit: row.rawUnit,
            rawSuPC: row.rawSuPC,
            price: row.price,
            itemId: exactItem.id,
            itemName: exactItem.name,
            matchScore: 1,
            matchMethod: "exact",
            selected: true,
          });
          continue;
        }

        // Fuzzy token match
        const fuzzy = bestMatch(row.rawName, dbItems);
        if (fuzzy && fuzzy.score >= 0.5) {
          matched.push({
            rawName: row.rawName,
            rawPrice: row.rawPrice,
            rawUnit: row.rawUnit,
            rawSuPC: row.rawSuPC,
            price: row.price,
            itemId: fuzzy.item.id,
            itemName: fuzzy.item.name,
            matchScore: fuzzy.score,
            matchMethod: "fuzzy",
            selected: fuzzy.score >= 0.7, // auto-select high-confidence matches
          });
        } else {
          needsLLM.push({
            rawName: row.rawName,
            price: row.price,
            rawUnit: row.rawUnit,
            rawPrice: row.rawPrice,
            rawSuPC: row.rawSuPC,
          });
        }
      }

      // ── 4. LLM fallback for low-confidence rows ────────────────────────────
      if (needsLLM.length > 0) {
        const llmResults = await llmMatchRows(
          needsLLM.map((r) => ({ rawName: r.rawName, price: r.price })),
          dbItems,
        );
        const llmMap = new Map(llmResults.map((r) => [r.rawName, r]));

        for (const row of needsLLM) {
          const llm = llmMap.get(row.rawName);
          if (llm) {
            matched.push({
              rawName: row.rawName,
              rawPrice: row.rawPrice,
              rawUnit: row.rawUnit,
              rawSuPC: row.rawSuPC,
              price: llm.price,
              itemId: llm.itemId,
              itemName: llm.matchedName,
              matchScore: 0.6,
              matchMethod: "llm",
              selected: true,
            });
          } else {
            unmatched.push(row.rawName);
          }
        }
      }

      return res.json({
        matched,
        unmatched,
        totalRows: parsedRows.length,
        vendorId,
        weekOf,
        restaurantSlug,
      });
    } catch (err: any) {
      console.error("Price upload preview error:", err);
      return res.status(500).json({ error: err.message || "Upload failed" });
    }
  });

  /**
   * POST /api/prices/upload-confirm
   * Body: JSON { restaurantSlug, vendorId, weekOf, rows: MatchedRow[] }
   * Commits only the rows where selected === true.
   */
  app.post("/api/prices/upload-confirm", async (req, res) => {
    try {
      const { restaurantSlug, vendorId, weekOf, rows } = req.body as {
        restaurantSlug: string;
        vendorId: number;
        weekOf: string;
        rows: Array<{
          itemId: number;
          price: number;
          rawUnit?: string;
          matchMethod: string;
          selected: boolean;
        }>;
      };

      if (!restaurantSlug || !vendorId || !weekOf || !Array.isArray(rows)) {
        return res.status(400).json({ error: "Missing required fields" });
      }

      const restaurant = await getRestaurantBySlug(restaurantSlug);
      if (!restaurant) return res.status(404).json({ error: "Restaurant not found" });

      const selectedRows = rows.filter((r) => r.selected);
      let saved = 0;
      const errors: string[] = [];

      for (const row of selectedRows) {
        try {
          await upsertPriceEntry({
            itemId: row.itemId,
            vendorId,
            restaurantId: restaurant.id,
            price: row.price.toFixed(4),
            unit: row.rawUnit || undefined,
            weekOf: new Date(weekOf),
            entryMethod: "bulk_paste", // closest existing enum value for file import
            notes: `Imported via file upload (${row.matchMethod} match)`,
          });
          saved++;
        } catch (e: any) {
          errors.push(`Item ${row.itemId}: ${e.message}`);
        }
      }

      return res.json({ saved, errors, total: selectedRows.length });
    } catch (err: any) {
      console.error("Price upload confirm error:", err);
      return res.status(500).json({ error: err.message || "Confirm failed" });
    }
  });
}
