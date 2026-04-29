/**
 * priceUpload.ts
 * Express routes for uploading Sysco / PFG / Greco CSV, Excel, or PDF price files.
 *
 * POST /api/prices/upload-preview  — parse file, return matched rows (no DB writes)
 * POST /api/prices/upload-confirm  — commit the confirmed rows to priceEntries
 *
 * PDF strategy:
 *   1. Run `pdftotext -layout` via child_process to preserve column alignment.
 *   2. Parse the layout text with a regex tuned for Greco/Sysco/PFG fixed-width format.
 *   3. If regex yields < 3 rows, fall back to LLM chunked extraction.
 *
 * Excel strategy:
 *   1. Read with xlsx (already a dep).
 *   2. Map well-known column names (Description, Unit Price, Pack Size, Item Number).
 *   3. Fall back to positional column detection.
 */
import type { Express } from "express";
import { execFile } from "child_process";
import { promisify } from "util";
import { writeFile, unlink } from "fs/promises";
import { tmpdir } from "os";
import { join } from "path";
import multer from "multer";
import * as XLSX from "xlsx";
import { getRestaurantBySlug, getItemsByRestaurant, upsertPriceEntry } from "./db";
import { invokeLLM } from "./_core/llm";

const execFileAsync = promisify(execFile);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 }, // 20 MB
});

// ─── Shared types ─────────────────────────────────────────────────────────────

interface ParsedRow {
  rawName: string;
  rawPrice: string;
  rawUnit: string;
  rawSuPC?: string;
  price: number | null;
}

interface DbItem { id: number; name: string; }

// ─── Text helpers ─────────────────────────────────────────────────────────────

export function normalise(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function tokenScore(a: string, b: string): number {
  const ta = new Set(normalise(a).split(" ").filter(Boolean));
  const tb = new Set(normalise(b).split(" ").filter(Boolean));
  if (!ta.size || !tb.size) return 0;
  let overlap = 0;
  for (const t of Array.from(ta)) if (tb.has(t)) overlap++;
  return overlap / Math.max(ta.size, tb.size);
}

export function bestMatch(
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

// ─── CSV / TSV helpers ────────────────────────────────────────────────────────

export function parseCsvText(text: string): Record<string, string>[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return [];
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

export function detectCol(keys: string[], candidates: string[]): string | undefined {
  for (const c of candidates) {
    const found = keys.find((k) => k.toLowerCase().includes(c.toLowerCase()));
    if (found) return found;
  }
  return undefined;
}

export function extractRows(rows: Record<string, string>[]): ParsedRow[] {
  if (!rows.length) return [];
  const keys = Object.keys(rows[0]);

  const nameCol = detectCol(keys, [
    "product description", "description", "item description",
    "product name", "item name", "name", "product", "item",
  ]) ?? keys[0];

  const priceCol = detectCol(keys, [
    "unit price", "case price", "each price", "price per case",
    "net price", "your price", "price", "cost", "amount",
  ]);

  const unitCol = detectCol(keys, ["pack size", "unit meas", "unit", "uom", "pack", "size"]);
  const supcCol = detectCol(keys, ["supc", "item number", "product code", "item code", "item #", "sku", "code"]);

  const result: ParsedRow[] = [];
  for (const row of rows) {
    const rawName = (row[nameCol] ?? "").trim();
    if (!rawName) continue;
    const rawPriceStr = priceCol ? String(row[priceCol] ?? "").trim() : "";
    const rawUnit = unitCol ? String(row[unitCol] ?? "").trim() : "";
    const rawSuPC = supcCol ? String(row[supcCol] ?? "").trim() : undefined;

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

// ─── Excel parsing ────────────────────────────────────────────────────────────

export function parseExcelBuffer(buf: Buffer): ParsedRow[] {
  const workbook = XLSX.read(buf, { type: "buffer" });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) return [];
  const sheet = workbook.Sheets[sheetName];

  // Use header:1 to get raw arrays first so we can find the real header row
  const rawArrays = XLSX.utils.sheet_to_json<string[]>(sheet, { header: 1, defval: "" });

  // Find the header row — look for a row containing "Description" or "Item"
  let headerRowIdx = 0;
  for (let i = 0; i < Math.min(rawArrays.length, 10); i++) {
    const row = rawArrays[i];
    const joined = row.join(" ").toLowerCase();
    if (joined.includes("description") || (joined.includes("item") && joined.includes("price"))) {
      headerRowIdx = i;
      break;
    }
  }

  // Re-read using the detected header row
  const rows = XLSX.utils.sheet_to_json<Record<string, string | number>>(sheet, {
    defval: "",
    range: headerRowIdx,
  });

  // Convert all values to strings for extractRows
  const stringRows = rows.map((r) => {
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(r)) {
      out[k] = String(v);
    }
    return out;
  });

  return extractRows(stringRows);
}

// ─── PDF parsing ──────────────────────────────────────────────────────────────

/**
 * Extract text from a PDF buffer using pdftotext -layout (poppler-utils).
 * Returns empty string if pdftotext is not available.
 */
async function pdfToLayoutText(buf: Buffer): Promise<string> {
  const tmpIn = join(tmpdir(), `price_upload_${Date.now()}.pdf`);
  try {
    await writeFile(tmpIn, buf);
    const { stdout } = await execFileAsync("pdftotext", ["-layout", tmpIn, "-"], {
      maxBuffer: 10 * 1024 * 1024,
    });
    return stdout;
  } finally {
    await unlink(tmpIn).catch(() => {});
  }
}

/**
 * Parse the fixed-width layout text produced by `pdftotext -layout` for
 * Greco / Sysco / PFG order guides.
 *
 * Expected line format (Greco):
 *   ZZZ  <ItemNum>  <Description>  <Class>  <Brand>  <UnitMeas>  <PackSize>  <Price>
 *
 * The price is always the last numeric token on the line.
 */
export function parseLayoutText(text: string): ParsedRow[] {
  const rows: ParsedRow[] = [];
  const lines = text.split(/\r?\n/);

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    // Must end with a price: digits, optional comma, dot, two digits
    const priceMatch = trimmed.match(/([\d,]+\.\d{2})\s*$/);
    if (!priceMatch) continue;

    const rawPriceStr = priceMatch[1];
    const price = parseFloat(rawPriceStr.replace(/,/g, ""));
    if (!price || price <= 0) continue;

    // Strip the trailing price from the line
    const withoutPrice = trimmed.slice(0, trimmed.lastIndexOf(priceMatch[0])).trim();

    // Try to detect the Greco/Sysco format: starts with a sequence code (ZZZ or similar)
    // followed by an item number (all digits, possibly with letters), then description
    // Pattern: <seq> <itemNum> <description> ...rest
    const grecoMatch = withoutPrice.match(
      /^([A-Z]{2,4})\s+(\w+)\s{2,}(.+?)\s{2,}/
    );

    if (grecoMatch) {
      const rawSuPC = grecoMatch[2].trim();
      const rawName = grecoMatch[3].trim();

      // Extract pack size — last whitespace-separated token before price that looks like a size
      // e.g. "1 GAL", "24/14OZ", "CASE", "1/30#"
      // We look at the remaining text after the description
      const afterDesc = withoutPrice.slice(grecoMatch[0].length).trim();
      // Pack size is usually the last 1-2 tokens
      const tokens = afterDesc.split(/\s{2,}/);
      const rawUnit = tokens.filter(Boolean).slice(-1)[0]?.trim() ?? "";

      rows.push({ rawName, rawPrice: rawPriceStr, rawUnit, rawSuPC, price });
    } else {
      // Generic fallback: take everything before the price as the name
      // Remove leading sequence codes (all-caps 2-5 char words)
      const cleaned = withoutPrice.replace(/^[A-Z]{2,5}\s+/, "").trim();
      // Item code at start: digits/alphanumeric up to first double-space
      const genericMatch = cleaned.match(/^(\w+)\s{2,}(.+)$/);
      if (genericMatch) {
        rows.push({
          rawName: genericMatch[2].trim(),
          rawPrice: rawPriceStr,
          rawUnit: "",
          rawSuPC: genericMatch[1].trim(),
          price,
        });
      } else {
        rows.push({ rawName: cleaned, rawPrice: rawPriceStr, rawUnit: "", price });
      }
    }
  }

  return rows;
}

/**
 * LLM-based extraction for PDFs where layout parsing fails.
 * Sends chunks of text to the LLM and asks it to extract item/price rows.
 */
async function llmExtractFromPdfText(pdfText: string): Promise<ParsedRow[]> {
  const CHUNK_SIZE = 6000;
  const chunks: string[] = [];
  for (let i = 0; i < pdfText.length; i += CHUNK_SIZE) {
    chunks.push(pdfText.slice(i, i + CHUNK_SIZE));
  }

  const allRows: ParsedRow[] = [];

  for (const chunk of chunks.slice(0, 5)) { // max 5 chunks to avoid timeout
    try {
      const response = await invokeLLM({
        messages: [
          {
            role: "system",
            content: "You are a data extraction assistant. Extract pricing data from vendor price list text. Return only valid JSON.",
          },
          {
            role: "user",
            content: `Extract all product pricing rows from this vendor price list text. For each row return: itemCode (vendor item number/SUPC), name (product description), price (unit price as number), unit (pack size/unit of measure).

Text:
${chunk}`,
          },
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "price_rows",
            strict: true,
            schema: {
              type: "object",
              properties: {
                rows: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      itemCode: { type: "string" },
                      name: { type: "string" },
                      price: { type: "number" },
                      unit: { type: "string" },
                    },
                    required: ["itemCode", "name", "price", "unit"],
                    additionalProperties: false,
                  },
                },
              },
              required: ["rows"],
              additionalProperties: false,
            },
          },
        },
      });

      const content = response.choices?.[0]?.message?.content ?? "";
      const parsed = JSON.parse(typeof content === "string" ? content : JSON.stringify(content));
      for (const r of (parsed.rows ?? [])) {
        if (r.name && r.price > 0) {
          allRows.push({
            rawName: r.name,
            rawPrice: String(r.price),
            rawUnit: r.unit ?? "",
            rawSuPC: r.itemCode ?? undefined,
            price: r.price,
          });
        }
      }
    } catch {
      // continue with next chunk
    }
  }

  return allRows;
}

// ─── Item matching (fuzzy + LLM fallback) ─────────────────────────────────────

async function llmMatchRows(
  unmatched: Array<{ rawName: string; price: number }>,
  dbItems: DbItem[],
): Promise<Array<{ rawName: string; matchedName: string; itemId: number; price: number }>> {
  if (!unmatched.length) return [];
  const itemList = dbItems.map((i) => i.name).slice(0, 300).join("\n");
  const inputList = unmatched.map((u) => `${u.rawName} | $${u.price.toFixed(2)}`).join("\n");

  try {
    const response = await invokeLLM({
      messages: [
        {
          role: "system",
          content: "You are a helpful assistant that matches vendor product names to a restaurant item database. Respond with valid JSON only.",
        },
        {
          role: "user",
          content: `Match each vendor item to the closest master item. Only include confident matches (>60%).

MASTER ITEMS:
${itemList}

VENDOR ITEMS (Name | Price):
${inputList}`,
        },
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
   */
  app.post("/api/prices/upload-preview", upload.single("file"), async (req, res) => {
    try {
      if (!req.file) return res.status(400).json({ error: "No file provided" });

      const restaurantSlug: string = req.body?.restaurantSlug || "sangrias";
      const vendorId: number = parseInt(req.body?.vendorId || "0");
      const weekOf: string = req.body?.weekOf || new Date().toISOString();

      if (!vendorId) return res.status(400).json({ error: "vendorId is required" });

      const restaurant = await getRestaurantBySlug(restaurantSlug);
      if (!restaurant) return res.status(404).json({ error: "Restaurant not found" });

      const dbItems = await getItemsByRestaurant(restaurant.id);
      if (!dbItems.length) return res.status(400).json({ error: "No items found for restaurant" });

      // ── Parse file ─────────────────────────────────────────────────────────
      const fileName = req.file.originalname || "upload";
      const ext = fileName.toLowerCase().split(".").pop() ?? "";

      let parsedRows: ParsedRow[] = [];

      if (ext === "pdf") {
        // Step 1: pdftotext -layout
        let layoutText = "";
        try {
          layoutText = await pdfToLayoutText(req.file.buffer);
        } catch (e) {
          console.warn("pdftotext failed:", e);
        }

        if (layoutText.trim()) {
          parsedRows = parseLayoutText(layoutText);
        }

        // Step 2: if layout parsing got < 3 rows, try pdf-parse then LLM
        if (parsedRows.length < 3) {
          let pdfText = layoutText;
          if (!pdfText.trim()) {
            try {
              const pdfParseModule = await import("pdf-parse");
              const pdfParse = (pdfParseModule as any).default || pdfParseModule;
              const pdfData = await pdfParse(req.file.buffer);
              pdfText = pdfData.text;
            } catch {
              // ignore
            }
          }
          if (pdfText.trim()) {
            parsedRows = await llmExtractFromPdfText(pdfText);
          }
        }

        if (!parsedRows.length) {
          return res.status(400).json({
            error: "Could not extract pricing data from this PDF. The file may be image-only or in an unsupported format. Please try the CSV or Excel export from your vendor portal.",
          });
        }
      } else if (ext === "xlsx" || ext === "xls") {
        parsedRows = parseExcelBuffer(req.file.buffer);
        if (!parsedRows.length) {
          return res.status(400).json({ error: "No data rows found in Excel file. Please check the file format." });
        }
      } else if (ext === "csv" || ext === "txt" || ext === "tsv") {
        const text = req.file.buffer.toString("utf-8");
        const rows = parseCsvText(text);
        parsedRows = extractRows(rows);
      } else {
        return res.status(400).json({ error: `Unsupported file type: .${ext}. Please upload a PDF, Excel (.xlsx/.xls), or CSV file.` });
      }

      // Filter rows with no price
      const rowsWithPrice = parsedRows.filter((r) => r.price !== null && r.price > 0);

      if (!rowsWithPrice.length) {
        return res.status(400).json({ error: "No rows with valid prices found in the file." });
      }

      // ── Match rows to DB items ─────────────────────────────────────────────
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

      for (const row of rowsWithPrice) {
        const price = row.price!;

        // Exact name match
        const exactItem = dbItems.find(
          (i) => normalise(i.name) === normalise(row.rawName)
        );
        if (exactItem) {
          matched.push({ rawName: row.rawName, rawPrice: row.rawPrice, rawUnit: row.rawUnit, rawSuPC: row.rawSuPC, price, itemId: exactItem.id, itemName: exactItem.name, matchScore: 1, matchMethod: "exact", selected: true });
          continue;
        }

        // Fuzzy token match
        const fuzzy = bestMatch(row.rawName, dbItems);
        if (fuzzy && fuzzy.score >= 0.5) {
          matched.push({ rawName: row.rawName, rawPrice: row.rawPrice, rawUnit: row.rawUnit, rawSuPC: row.rawSuPC, price, itemId: fuzzy.item.id, itemName: fuzzy.item.name, matchScore: fuzzy.score, matchMethod: "fuzzy", selected: fuzzy.score >= 0.7 });
        } else {
          needsLLM.push({ rawName: row.rawName, price, rawUnit: row.rawUnit, rawPrice: row.rawPrice, rawSuPC: row.rawSuPC });
        }
      }

      // LLM fallback for low-confidence rows
      if (needsLLM.length > 0) {
        const llmResults = await llmMatchRows(
          needsLLM.map((r) => ({ rawName: r.rawName, price: r.price })),
          dbItems,
        );
        const llmMap = new Map(llmResults.map((r) => [r.rawName, r]));

        for (const row of needsLLM) {
          const llm = llmMap.get(row.rawName);
          if (llm) {
            matched.push({ rawName: row.rawName, rawPrice: row.rawPrice, rawUnit: row.rawUnit, rawSuPC: row.rawSuPC, price: llm.price, itemId: llm.itemId, itemName: llm.matchedName, matchScore: 0.6, matchMethod: "llm", selected: true });
          } else {
            unmatched.push(row.rawName);
          }
        }
      }

      return res.json({
        matched,
        unmatched,
        totalRows: rowsWithPrice.length,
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
   * Body: JSON { restaurantSlug, vendorId, weekOf, rows }
   */
  app.post("/api/prices/upload-confirm", async (req, res) => {
    try {
      const { restaurantSlug, vendorId, weekOf, rows } = req.body as {
        restaurantSlug: string;
        vendorId: number;
        weekOf: string;
        rows: Array<{ itemId: number; price: number; rawUnit?: string; matchMethod: string; selected: boolean }>;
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
            entryMethod: "bulk_paste",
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
