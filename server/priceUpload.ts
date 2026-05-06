/**
 * priceUpload.ts
 * Express routes for uploading vendor price files with auto-detection.
 *
 * Supported vendors:
 *   1. SYSCO — H/F/P row format (Shop List, Shop History exports)
 *   2. PFG — CSV with "Product Number" header or PFG-style short codes
 *   3. Greco — PDF (pdftotext -layout) or Excel
 *   4. Generic/Martin Bros — fallback column detection
 *
 * POST /api/prices/upload-preview  — parse file, auto-detect vendor, return matched rows
 * POST /api/prices/upload-confirm  — commit the confirmed rows to priceEntries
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
  rawBrand?: string;
  rawCategory?: string;
  rawPackSize?: string;
  price: number | null;
  priceType?: "case" | "split" | "per_lb" | "unit";
}

interface DbItem { id: number; name: string; }

type DetectedVendor = "sysco" | "pfg" | "greco" | "generic";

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

// ─── Sysco H/F/P format parser ───────────────────────────────────────────────

/**
 * Detect if a CSV text uses Sysco's H/F/P row format.
 * - First data row starts with "H" (header metadata)
 * - Second row starts with "F" and contains "SUPC"
 * - Data rows start with "P"
 */
export function isSyscoCsv(text: string): boolean {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 3) return false;

  // Parse first cell of each line
  const firstCells = lines.slice(0, 3).map((l) => {
    const match = l.match(/^"?([A-Z])"?/);
    return match ? match[1] : "";
  });

  // Pattern: H, F, P
  if (firstCells[0] === "H" && firstCells[1] === "F" && firstCells[2] === "P") return true;

  // Alternative: check if second row contains SUPC
  if (lines[1] && lines[1].toUpperCase().includes("SUPC")) return true;

  return false;
}

/**
 * Parse Sysco H/F/P format CSV.
 * Row structure (from "F" row):
 *   Col 0: Row type (H/F/P)
 *   Col 1: SUPC
 *   Col 2: Case Qty
 *   Col 3: Split Qty
 *   Col 4: Code
 *   Col 5: Item Status
 *   Col 6: Replaced Item
 *   Col 7: Pack
 *   Col 8: Size
 *   Col 9: Unit
 *   Col 10: Brand
 *   Col 11: Mfr #
 *   Col 12: Desc
 *   Col 13: Cat (Category)
 *   Col 14: Case $
 *   Col 15: Split $
 *   Col 16: Per Lb
 */
export function parseSyscoCsv(text: string): ParsedRow[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  const rows: ParsedRow[] = [];

  for (const line of lines) {
    // Parse CSV with proper quote handling
    const cells = parseCsvLine(line);
    if (!cells.length || cells[0] !== "P") continue;

    const supc = (cells[1] ?? "").trim();
    const pack = (cells[7] ?? "").trim();
    const size = (cells[8] ?? "").trim();
    const unit = (cells[9] ?? "").trim();
    const brand = (cells[10] ?? "").trim();
    const desc = (cells[12] ?? "").trim();
    const category = (cells[13] ?? "").trim();
    const casePriceStr = (cells[14] ?? "").trim();
    const splitPriceStr = (cells[15] ?? "").trim();
    const perLbStr = (cells[16] ?? "").trim();

    if (!desc) continue;

    // Determine best price: prefer Case $, then Split $, then Per Lb
    let price: number | null = null;
    let rawPriceStr = "";
    let priceType: "case" | "split" | "per_lb" = "case";

    const casePrice = parseFloat(casePriceStr.replace(/[$,]/g, ""));
    const splitPrice = parseFloat(splitPriceStr.replace(/[$,]/g, ""));
    const perLb = perLbStr.toUpperCase() === "Y" ? null : parseFloat(perLbStr.replace(/[$,]/g, ""));

    if (casePrice > 0) {
      price = casePrice;
      rawPriceStr = casePriceStr;
      priceType = "case";
    } else if (splitPrice > 0) {
      price = splitPrice;
      rawPriceStr = splitPriceStr;
      priceType = "split";
    } else if (perLb && perLb > 0) {
      price = perLb;
      rawPriceStr = perLbStr;
      priceType = "per_lb";
    }

    // Build pack size string
    const packSize = [pack, size].filter(Boolean).join(" x ");
    const rawUnit = [packSize, unit].filter(Boolean).join(" ");

    rows.push({
      rawName: desc,
      rawPrice: rawPriceStr,
      rawUnit,
      rawSuPC: supc || undefined,
      rawBrand: brand || undefined,
      rawCategory: category || undefined,
      rawPackSize: packSize || undefined,
      price,
      priceType,
    });
  }

  return rows;
}

/**
 * Parse a single CSV line with proper quote handling.
 */
function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === "," && !inQuotes) {
      cells.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  cells.push(current);
  return cells;
}

// ─── PFG detection ───────────────────────────────────────────────────────────

export function isPfgCsv(text: string): boolean {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (!lines.length) return false;
  const headerLine = lines[0].toLowerCase();
  if (headerLine.includes("product number") || headerLine.includes("product code")) return true;
  // PFG-style short codes in first few data rows (e.g., "KG066", "DR422")
  const pfgCodePattern = /^"?[A-Z]{2}\d{3}"?/;
  let pfgMatches = 0;
  for (let i = 1; i < Math.min(lines.length, 6); i++) {
    if (pfgCodePattern.test(lines[i])) pfgMatches++;
  }
  return pfgMatches >= 2;
}

// ─── Generic CSV / TSV helpers ───────────────────────────────────────────────

export function parseCsvText(text: string): Record<string, string>[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return [];
  const delim = lines[0].includes("\t") ? "\t" : ",";

  // Use proper CSV parsing for quoted fields
  const parseRow = (line: string): string[] => {
    if (delim === "\t") return line.split("\t").map((v) => v.trim().replace(/^"|"$/g, ""));
    return parseCsvLine(line);
  };

  const headers = parseRow(lines[0]);
  const rows: Record<string, string>[] = [];
  for (let i = 1; i < lines.length; i++) {
    const vals = parseRow(lines[i]);
    const row: Record<string, string> = {};
    headers.forEach((h, idx) => { row[h] = (vals[idx] ?? "").trim(); });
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
  const supcCol = detectCol(keys, ["supc", "item number", "product number", "product code", "item code", "item #", "sku", "code"]);
  const brandCol = detectCol(keys, ["brand", "brand name", "mfr", "manufacturer"]);
  const catCol = detectCol(keys, ["category", "cat", "class", "department"]);

  const result: ParsedRow[] = [];
  for (const row of rows) {
    const rawName = (row[nameCol] ?? "").trim();
    if (!rawName) continue;
    const rawPriceStr = priceCol ? String(row[priceCol] ?? "").trim() : "";
    const rawUnit = unitCol ? String(row[unitCol] ?? "").trim() : "";
    const rawSuPC = supcCol ? String(row[supcCol] ?? "").trim() : undefined;
    const rawBrand = brandCol ? String(row[brandCol] ?? "").trim() : undefined;
    const rawCategory = catCol ? String(row[catCol] ?? "").trim() : undefined;

    const cleaned = rawPriceStr.replace(/[$,\s]/g, "");
    const price = cleaned ? parseFloat(cleaned) : null;

    result.push({
      rawName,
      rawPrice: rawPriceStr,
      rawUnit,
      rawSuPC,
      rawBrand,
      rawCategory,
      price: price && price > 0 ? price : null,
    });
  }
  return result;
}

// ─── Excel parsing ────────────────────────────────────────────────────────────

export function parseExcelBuffer(buf: Buffer): { rows: ParsedRow[]; vendor: DetectedVendor } {
  const workbook = XLSX.read(buf, { type: "buffer" });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) return { rows: [], vendor: "generic" };
  const sheet = workbook.Sheets[sheetName];

  // Use header:1 to get raw arrays first so we can find the real header row
  const rawArrays = XLSX.utils.sheet_to_json<string[]>(sheet, { header: 1, defval: "" });

  // Check if this is Sysco format in Excel (H/F/P rows)
  if (rawArrays.length >= 3) {
    const firstCell = String(rawArrays[0]?.[0] ?? "").trim();
    const secondRowJoined = (rawArrays[1] ?? []).join(",").toUpperCase();
    if (firstCell === "H" && secondRowJoined.includes("SUPC")) {
      // It's Sysco format in Excel — reconstruct as CSV and parse
      const csvText = rawArrays.map((row) =>
        row.map((cell: any) => `"${String(cell).replace(/"/g, '""')}"`).join(",")
      ).join("\n");
      return { rows: parseSyscoCsv(csvText), vendor: "sysco" };
    }
  }

  // Find the header row — look for a row containing "Description" or "Item"
  let headerRowIdx = 0;
  for (let i = 0; i < Math.min(rawArrays.length, 10); i++) {
    const row = rawArrays[i];
    const joined = (row ?? []).join(" ").toLowerCase();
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

  // Detect vendor from column names
  const keys = stringRows.length > 0 ? Object.keys(stringRows[0]) : [];
  const keysLower = keys.map((k) => k.toLowerCase()).join(" ");
  let vendor: DetectedVendor = "generic";
  if (keysLower.includes("supc")) vendor = "sysco";
  else if (keysLower.includes("product number") || keysLower.includes("product code")) vendor = "pfg";
  else if (keysLower.includes("sequence") || keysLower.includes("item number")) vendor = "greco";

  return { rows: extractRows(stringRows), vendor };
}

// ─── PDF parsing ──────────────────────────────────────────────────────────────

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

    const withoutPrice = trimmed.slice(0, trimmed.lastIndexOf(priceMatch[0])).trim();

    // Greco format: <seq> <itemNum> <description> ...rest
    const grecoMatch = withoutPrice.match(
      /^([A-Z]{2,4})\s+(\w+)\s{2,}(.+?)\s{2,}/
    );

    if (grecoMatch) {
      const rawSuPC = grecoMatch[2].trim();
      const rawName = grecoMatch[3].trim();
      const afterDesc = withoutPrice.slice(grecoMatch[0].length).trim();
      const tokens = afterDesc.split(/\s{2,}/);
      const rawUnit = tokens.filter(Boolean).slice(-1)[0]?.trim() ?? "";

      rows.push({ rawName, rawPrice: rawPriceStr, rawUnit, rawSuPC, price });
    } else {
      const cleaned = withoutPrice.replace(/^[A-Z]{2,5}\s+/, "").trim();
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

async function llmExtractFromPdfText(pdfText: string): Promise<ParsedRow[]> {
  const CHUNK_SIZE = 6000;
  const chunks: string[] = [];
  for (let i = 0; i < pdfText.length; i += CHUNK_SIZE) {
    chunks.push(pdfText.slice(i, i + CHUNK_SIZE));
  }

  const allRows: ParsedRow[] = [];

  for (const chunk of chunks.slice(0, 5)) {
    try {
      const response = await invokeLLM({
        messages: [
          {
            role: "system",
            content: "You are a data extraction assistant. Extract pricing data from vendor price list text. Return only valid JSON.",
          },
          {
            role: "user",
            content: `Extract all product items with their prices from this vendor price list text. For each item extract: itemCode, name, price (number), unit (pack size or unit of measure), brand, category.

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
                      brand: { type: "string" },
                      category: { type: "string" },
                    },
                    required: ["itemCode", "name", "price", "unit", "brand", "category"],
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
            rawBrand: r.brand ?? undefined,
            rawCategory: r.category ?? undefined,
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

// ─── Vendor auto-detection ───────────────────────────────────────────────────

export function detectVendorFromCsv(text: string): DetectedVendor {
  if (isSyscoCsv(text)) return "sysco";
  if (isPfgCsv(text)) return "pfg";
  return "generic";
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
   * Body: multipart/form-data  { file, restaurantSlug, vendorId (optional), weekOf }
   * vendorId is now optional — auto-detected from file structure
   */
  app.post("/api/prices/upload-preview", upload.single("file"), async (req, res) => {
    try {
      if (!req.file) return res.status(400).json({ error: "No file provided" });

      const restaurantSlug: string = req.body?.restaurantSlug || "sangrias";
      const vendorId: number = parseInt(req.body?.vendorId || "0");
      const weekOf: string = req.body?.weekOf || new Date().toISOString();

      const restaurant = await getRestaurantBySlug(restaurantSlug);
      if (!restaurant) return res.status(404).json({ error: "Restaurant not found" });

      const dbItems = await getItemsByRestaurant(restaurant.id);
      if (!dbItems.length) return res.status(400).json({ error: "No items found for restaurant" });

      // ── Parse file ─────────────────────────────────────────────────────────
      const fileName = req.file.originalname || "upload";
      const ext = fileName.toLowerCase().split(".").pop() ?? "";

      let parsedRows: ParsedRow[] = [];
      let detectedVendor: DetectedVendor = "generic";

      if (ext === "pdf") {
        detectedVendor = "greco"; // PDFs are typically from Greco
        let layoutText = "";
        try {
          layoutText = await pdfToLayoutText(req.file.buffer);
        } catch (e) {
          console.warn("pdftotext failed:", e);
        }

        if (layoutText.trim()) {
          parsedRows = parseLayoutText(layoutText);
        }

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
            error: "Could not extract pricing data from this PDF. The file may be image-only or in an unsupported format.",
          });
        }
      } else if (ext === "xlsx" || ext === "xls") {
        const result = parseExcelBuffer(req.file.buffer);
        parsedRows = result.rows;
        detectedVendor = result.vendor;
        if (!parsedRows.length) {
          return res.status(400).json({ error: "No data rows found in Excel file." });
        }
      } else if (ext === "csv" || ext === "txt" || ext === "tsv") {
        const text = req.file.buffer.toString("utf-8");
        detectedVendor = detectVendorFromCsv(text);

        if (detectedVendor === "sysco") {
          parsedRows = parseSyscoCsv(text);
        } else {
          const rows = parseCsvText(text);
          parsedRows = extractRows(rows);
        }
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
        rawBrand?: string;
        rawCategory?: string;
        rawPackSize?: string;
        price: number;
        priceType?: string;
        itemId: number;
        itemName: string;
        matchScore: number;
        matchMethod: "exact" | "fuzzy" | "llm";
        selected: boolean;
      };

      const matched: MatchedRow[] = [];
      const needsLLM: Array<{ rawName: string; price: number; rawUnit: string; rawPrice: string; rawSuPC?: string; rawBrand?: string; rawCategory?: string; rawPackSize?: string; priceType?: string }> = [];
      const unmatched: Array<{ rawName: string; rawPrice: string; rawUnit: string; rawSuPC?: string; rawBrand?: string; rawCategory?: string }> = [];

      for (const row of rowsWithPrice) {
        const price = row.price!;

        // Exact name match
        const exactItem = dbItems.find(
          (i) => normalise(i.name) === normalise(row.rawName)
        );
        if (exactItem) {
          matched.push({ rawName: row.rawName, rawPrice: row.rawPrice, rawUnit: row.rawUnit, rawSuPC: row.rawSuPC, rawBrand: row.rawBrand, rawCategory: row.rawCategory, rawPackSize: row.rawPackSize, price, priceType: row.priceType, itemId: exactItem.id, itemName: exactItem.name, matchScore: 1, matchMethod: "exact", selected: true });
          continue;
        }

        // Fuzzy token match
        const fuzzy = bestMatch(row.rawName, dbItems);
        if (fuzzy && fuzzy.score >= 0.5) {
          matched.push({ rawName: row.rawName, rawPrice: row.rawPrice, rawUnit: row.rawUnit, rawSuPC: row.rawSuPC, rawBrand: row.rawBrand, rawCategory: row.rawCategory, rawPackSize: row.rawPackSize, price, priceType: row.priceType, itemId: fuzzy.item.id, itemName: fuzzy.item.name, matchScore: fuzzy.score, matchMethod: "fuzzy", selected: fuzzy.score >= 0.7 });
        } else {
          needsLLM.push({ rawName: row.rawName, price, rawUnit: row.rawUnit, rawPrice: row.rawPrice, rawSuPC: row.rawSuPC, rawBrand: row.rawBrand, rawCategory: row.rawCategory, rawPackSize: row.rawPackSize, priceType: row.priceType });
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
            matched.push({ rawName: row.rawName, rawPrice: row.rawPrice, rawUnit: row.rawUnit, rawSuPC: row.rawSuPC, rawBrand: row.rawBrand, rawCategory: row.rawCategory, rawPackSize: row.rawPackSize, price: llm.price, priceType: row.priceType, itemId: llm.itemId, itemName: llm.matchedName, matchScore: 0.6, matchMethod: "llm", selected: true });
          } else {
            unmatched.push({ rawName: row.rawName, rawPrice: row.rawPrice, rawUnit: row.rawUnit, rawSuPC: row.rawSuPC, rawBrand: row.rawBrand, rawCategory: row.rawCategory });
          }
        }
      }

      return res.json({
        matched,
        unmatched,
        totalRows: rowsWithPrice.length,
        detectedVendor,
        vendorId,
        weekOf,
        restaurantSlug,
        fileName,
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
