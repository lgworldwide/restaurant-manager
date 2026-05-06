/**
 * priceUpload.ts
 * Express routes for uploading vendor price files with auto-detection.
 *
 * Supported vendors:
 *   1. SYSCO — H/F/P row format (Shop List, Shop History, Purchase History exports)
 *   2. PFG / PFS Shawano — CSV with "PFS Shawano" or "Order Guide" header metadata,
 *      or header row containing "Category Name" + "Product Number" + "Pack Size"
 *   3. Greco & Sons — PDF (pdftotext -layout), Excel, or headerless CSV with
 *      ALL CAPS descriptions and numeric category codes
 *   4. Martin Produce — photo/image upload with AI vision extraction (Spanish products)
 *   5. Generic/Martin Bros — fallback column detection for unknown CSV/Excel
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
  pricedByWeight?: boolean;
}

interface DbItem { id: number; name: string; }

export type DetectedVendor = "sysco" | "pfg" | "greco" | "martin_produce" | "generic";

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

// ─── CSV line parser ─────────────────────────────────────────────────────────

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

// ═══════════════════════════════════════════════════════════════════════════════
// 1. SYSCO H/F/P format
// ═══════════════════════════════════════════════════════════════════════════════

export function isSyscoCsv(text: string): boolean {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 3) return false;

  const firstCells = lines.slice(0, 3).map((l) => {
    const match = l.match(/^"?([A-Z])"?/);
    return match ? match[1] : "";
  });

  if (firstCells[0] === "H" && firstCells[1] === "F" && firstCells[2] === "P") return true;
  if (lines[1] && lines[1].toUpperCase().includes("SUPC")) return true;

  return false;
}

export function parseSyscoCsv(text: string): ParsedRow[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  const rows: ParsedRow[] = [];

  for (const line of lines) {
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

    let price: number | null = null;
    let rawPriceStr = "";
    let priceType: "case" | "split" | "per_lb" = "case";

    const casePrice = parseFloat(casePriceStr.replace(/[$,]/g, ""));
    const splitPrice = parseFloat(splitPriceStr.replace(/[$,]/g, ""));
    const perLbFlag = perLbStr.toUpperCase() === "Y";

    if (casePrice > 0) {
      price = casePrice;
      rawPriceStr = casePriceStr;
      priceType = "case";
    } else if (splitPrice > 0) {
      price = splitPrice;
      rawPriceStr = splitPriceStr;
      priceType = "split";
    } else if (!perLbFlag) {
      const perLbVal = parseFloat(perLbStr.replace(/[$,]/g, ""));
      if (perLbVal > 0) {
        price = perLbVal;
        rawPriceStr = perLbStr;
        priceType = "per_lb";
      }
    }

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
      pricedByWeight: perLbFlag,
    });
  }

  return rows;
}

// ═══════════════════════════════════════════════════════════════════════════════
// 2. PFG / PFS Shawano format
// ═══════════════════════════════════════════════════════════════════════════════

export function isPfgCsv(text: string): boolean {
  const lines = text.split(/\r?\n/);
  // Check first 10 lines for PFG metadata markers
  const headerBlock = lines.slice(0, 10).join("\n").toLowerCase();

  // Detection: "PFS Shawano" or "Order Guide" or "Order List" in first few rows
  if (headerBlock.includes("pfs shawano") || headerBlock.includes("pfs-shawano")) return true;
  if (headerBlock.includes("order guide") || headerBlock.includes("order list")) return true;

  // Or header row contains "Category Name" + "Product Number" + "Pack Size"
  for (let i = 0; i < Math.min(lines.length, 10); i++) {
    const lower = lines[i].toLowerCase();
    if (lower.includes("category name") && lower.includes("product number") && lower.includes("pack size")) return true;
  }

  // PFG-style short codes in first few data rows (e.g., "KG066", "DR422")
  const pfgCodePattern = /^"?[A-Z]{2}\d{3}"?/;
  let pfgMatches = 0;
  for (let i = 1; i < Math.min(lines.length, 10); i++) {
    if (pfgCodePattern.test(lines[i].trim())) pfgMatches++;
  }
  if (pfgMatches >= 2) return true;

  return false;
}

export function parsePfgCsv(text: string): ParsedRow[] {
  const lines = text.split(/\r?\n/);
  const rows: ParsedRow[] = [];

  // Find the header row — contains "Category Name" or "Product Description" or "Product Number"
  let headerIdx = -1;
  for (let i = 0; i < Math.min(lines.length, 15); i++) {
    const lower = lines[i].toLowerCase();
    if (
      (lower.includes("category name") || lower.includes("product description")) &&
      (lower.includes("product number") || lower.includes("price"))
    ) {
      headerIdx = i;
      break;
    }
  }

  if (headerIdx === -1) return [];

  // Parse header
  const headerCells = parseCsvLine(lines[headerIdx]);
  const colMap: Record<string, number> = {};
  headerCells.forEach((cell, idx) => {
    colMap[cell.trim().toLowerCase()] = idx;
  });

  // Column indices
  const catIdx = colMap["category name"] ?? -1;
  const customDescIdx = colMap["custom product description"] ?? -1;
  const descIdx = colMap["product description"] ?? -1;
  const brandIdx = colMap["brand"] ?? -1;
  const customNumIdx = colMap["custom product number"] ?? -1;
  const prodNumIdx = colMap["product number"] ?? -1;
  const packSizeIdx = colMap["pack size"] ?? -1;
  const uomIdx = colMap["uom"] ?? -1;
  const priceIdx = colMap["price"] ?? -1;
  const lastPurchaseIdx = colMap["last purchase (qty & date)"] ?? colMap["last purchase"] ?? -1;

  // Parse data rows
  for (let i = headerIdx + 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    // Skip footer lines
    if (line.toLowerCase().startsWith("generated:") || line.toLowerCase().startsWith("disclaimer:")) continue;

    const cells = parseCsvLine(line);

    // Get description: prefer custom, then standard, then category (if category is the first column)
    let desc = customDescIdx >= 0 ? (cells[customDescIdx] ?? "").trim() : "";
    if (!desc) desc = descIdx >= 0 ? (cells[descIdx] ?? "").trim() : "";
    if (!desc && catIdx === 0) desc = (cells[0] ?? "").trim(); // Category Name is first column = product name
    if (!desc) continue;

    const category = catIdx >= 0 ? (cells[catIdx] ?? "").trim() : "";
    const brand = brandIdx >= 0 ? (cells[brandIdx] ?? "").trim() : "";
    const prodNum = prodNumIdx >= 0 ? (cells[prodNumIdx] ?? "").trim() : "";
    const customNum = customNumIdx >= 0 ? (cells[customNumIdx] ?? "").trim() : "";
    const packSize = packSizeIdx >= 0 ? (cells[packSizeIdx] ?? "").trim() : "";
    const uom = uomIdx >= 0 ? (cells[uomIdx] ?? "").trim() : "";
    const rawPriceStr = priceIdx >= 0 ? (cells[priceIdx] ?? "").trim() : "";

    // Parse price — may have $ prefix and /lb suffix
    let pricedByWeight = false;
    let priceClean = rawPriceStr.replace(/^\$/, "").trim();
    if (priceClean.toLowerCase().endsWith("/lb")) {
      pricedByWeight = true;
      priceClean = priceClean.replace(/\/lb$/i, "").trim();
    }
    const price = parseFloat(priceClean.replace(/,/g, ""));

    const rawUnit = [packSize, uom].filter(Boolean).join(" ");
    const itemCode = customNum || prodNum;

    rows.push({
      rawName: desc,
      rawPrice: rawPriceStr,
      rawUnit,
      rawSuPC: itemCode || undefined,
      rawBrand: brand || undefined,
      rawCategory: category || undefined,
      rawPackSize: packSize || undefined,
      price: price > 0 ? price : null,
      priceType: pricedByWeight ? "per_lb" : "case",
      pricedByWeight,
    });
  }

  return rows;
}

// ═══════════════════════════════════════════════════════════════════════════════
// 3. GRECO & Sons — headerless CSV with ALL CAPS, numeric category codes
// ═══════════════════════════════════════════════════════════════════════════════

export function isGrecoCsv(text: string): boolean {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 3) return false;

  // Greco headerless format: rows have pattern like:
  // ITEMNUM,DESCRIPTION,##,CATEGORY,UNIT,PRICE,Y/N
  // Item numbers are short numeric, descriptions are ALL CAPS, last col is Y or N
  let grecoMatches = 0;
  for (let i = 0; i < Math.min(lines.length, 10); i++) {
    const cells = parseCsvLine(lines[i]);
    if (cells.length < 6) continue;

    const itemNum = cells[0].trim();
    const desc = cells[1].trim();
    const lastCell = cells[cells.length - 1].trim().toUpperCase();

    // Item number is numeric (or short alphanumeric), desc is ALL CAPS, last cell is Y or N
    const isNumericCode = /^\d{3,6}$/.test(itemNum);
    const isAllCaps = desc.length > 3 && desc === desc.toUpperCase() && /[A-Z]/.test(desc);
    const isYN = lastCell === "Y" || lastCell === "N";

    if (isNumericCode && isAllCaps && isYN) grecoMatches++;
  }

  return grecoMatches >= 2;
}

export function parseGrecoCsv(text: string): ParsedRow[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  const rows: ParsedRow[] = [];

  for (const line of lines) {
    const cells = parseCsvLine(line);
    if (cells.length < 6) continue;

    // Skip if first cell looks like a header
    const firstCell = cells[0].trim();
    if (firstCell.toLowerCase() === "item number" || firstCell.toLowerCase() === "sequence") continue;

    // Format: ItemNumber, Description, PackSizeCode, Category, Unit, Price, PricedByWeight
    // But category may contain commas embedded (e.g., "04GRECO,MTSTOCK" or "22,SPICES")
    // Strategy: work from both ends since we know last col is Y/N and second-to-last is price

    const lastIdx = cells.length - 1;
    const pricedByWeightStr = cells[lastIdx].trim().toUpperCase();
    const isYN = pricedByWeightStr === "Y" || pricedByWeightStr === "N";

    if (!isYN) continue;

    const pricedByWeight = pricedByWeightStr === "Y";

    // Price is the cell before Y/N
    const rawPriceStr = cells[lastIdx - 1].trim();
    const price = parseFloat(rawPriceStr.replace(/[$,]/g, ""));
    if (!price || price <= 0) continue;

    // Unit is the cell before price
    const unit = cells[lastIdx - 2].trim();

    // Item number is first cell
    const itemNum = firstCell;

    // Description is second cell
    const desc = cells[1].trim();
    if (!desc) continue;

    // Pack size code is third cell (numeric code)
    const packCode = cells[2].trim();

    // Category is everything between pack code and unit (cells 3 to lastIdx-3)
    const categoryParts: string[] = [];
    for (let i = 3; i <= lastIdx - 3; i++) {
      if (cells[i].trim()) categoryParts.push(cells[i].trim());
    }
    const category = categoryParts.join(",");

    rows.push({
      rawName: desc,
      rawPrice: rawPriceStr,
      rawUnit: unit,
      rawSuPC: itemNum || undefined,
      rawBrand: undefined,
      rawCategory: category || undefined,
      rawPackSize: packCode || undefined,
      price,
      priceType: "unit",
      pricedByWeight,
    });
  }

  return rows;
}

// ═══════════════════════════════════════════════════════════════════════════════
// 4. Martin Produce — AI vision extraction from photo
// ═══════════════════════════════════════════════════════════════════════════════

async function extractPricesFromImage(buffer: Buffer, mimeType: string): Promise<ParsedRow[]> {
  const base64 = buffer.toString("base64");

  const response = await invokeLLM({
    messages: [
      {
        role: "system",
        content: `You are a data extraction assistant specializing in vendor price sheets. Extract ALL product items and their prices from the provided image. The image may be a photographed price sheet from Martin Produce or similar vendors. Products may be in SPANISH. The sheet may have a multi-column layout (e.g., 3 columns across). Extract every product you can see. Return valid JSON only.`,
      },
      {
        role: "user",
        content: [
          {
            type: "text",
            text: "Extract all product names and prices from this vendor price sheet image. Include item codes if visible. Products may be in Spanish (e.g., TOMATE, LECHUGA, AGUACATE). Prices are numeric values. Include the unit/pack size if visible (e.g., 25LB, 24PZ, GRANDE).",
          },
          {
            type: "image_url",
            image_url: {
              url: `data:${mimeType};base64,${base64}`,
              detail: "high",
            },
          },
        ] as any,
      },
    ],
    response_format: {
      type: "json_schema",
      json_schema: {
        name: "price_extraction",
        strict: true,
        schema: {
          type: "object",
          properties: {
            vendor: { type: "string", description: "Detected vendor name from the image" },
            rows: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  name: { type: "string", description: "Product name (may be in Spanish)" },
                  price: { type: "number", description: "Price as a number" },
                  unit: { type: "string", description: "Pack size or unit (e.g., 25LB, 24PZ, CASE)" },
                  itemCode: { type: "string", description: "Item code/number if visible, empty string if not" },
                  category: { type: "string", description: "Category if visible, empty string if not" },
                },
                required: ["name", "price", "unit", "itemCode", "category"],
                additionalProperties: false,
              },
            },
          },
          required: ["vendor", "rows"],
          additionalProperties: false,
        },
      },
    },
  });

  const content = response.choices?.[0]?.message?.content ?? "";
  const parsed = JSON.parse(typeof content === "string" ? content : JSON.stringify(content));

  const rows: ParsedRow[] = [];
  for (const r of (parsed.rows ?? [])) {
    if (r.name && r.price > 0) {
      rows.push({
        rawName: r.name,
        rawPrice: String(r.price),
        rawUnit: r.unit ?? "",
        rawSuPC: r.itemCode || undefined,
        rawCategory: r.category || undefined,
        price: r.price,
        priceType: "unit",
      });
    }
  }

  return rows;
}

// ═══════════════════════════════════════════════════════════════════════════════
// 5. Generic CSV / TSV helpers (fallback)
// ═══════════════════════════════════════════════════════════════════════════════

export function parseCsvText(text: string): Record<string, string>[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return [];
  const delim = lines[0].includes("\t") ? "\t" : ",";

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

    let pricedByWeight = false;
    let cleaned = rawPriceStr.replace(/^\$/, "").trim();
    if (cleaned.toLowerCase().endsWith("/lb")) {
      pricedByWeight = true;
      cleaned = cleaned.replace(/\/lb$/i, "").trim();
    }
    cleaned = cleaned.replace(/[$,\s]/g, "");
    const price = cleaned ? parseFloat(cleaned) : null;

    result.push({
      rawName,
      rawPrice: rawPriceStr,
      rawUnit,
      rawSuPC,
      rawBrand,
      rawCategory,
      price: price && price > 0 ? price : null,
      pricedByWeight,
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

  const rawArrays = XLSX.utils.sheet_to_json<string[]>(sheet, { header: 1, defval: "" });

  // Check if this is Sysco format in Excel (H/F/P rows)
  if (rawArrays.length >= 3) {
    const firstCell = String(rawArrays[0]?.[0] ?? "").trim();
    const secondRowJoined = (rawArrays[1] ?? []).join(",").toUpperCase();
    if (firstCell === "H" && secondRowJoined.includes("SUPC")) {
      const csvText = rawArrays.map((row) =>
        row.map((cell: any) => `"${String(cell).replace(/"/g, '""')}"`).join(",")
      ).join("\n");
      return { rows: parseSyscoCsv(csvText), vendor: "sysco" };
    }
  }

  // Check if this is PFG format in Excel
  const firstTenRows = rawArrays.slice(0, 10).map((r) => (r ?? []).join(" ").toLowerCase());
  const headerBlock = firstTenRows.join("\n");
  if (headerBlock.includes("pfs shawano") || headerBlock.includes("order guide") || headerBlock.includes("order list")) {
    const csvText = rawArrays.map((row) =>
      row.map((cell: any) => `"${String(cell).replace(/"/g, '""')}"`).join(",")
    ).join("\n");
    return { rows: parsePfgCsv(csvText), vendor: "pfg" };
  }
  // PFG header detection
  for (const rowText of firstTenRows) {
    if (rowText.includes("category name") && rowText.includes("product number") && rowText.includes("pack size")) {
      const csvText = rawArrays.map((row) =>
        row.map((cell: any) => `"${String(cell).replace(/"/g, '""')}"`).join(",")
      ).join("\n");
      return { rows: parsePfgCsv(csvText), vendor: "pfg" };
    }
  }

  // Check if this is Greco format (headerless, ALL CAPS, numeric codes)
  const grecoTestText = rawArrays.map((row) =>
    row.map((cell: any) => `${String(cell)}`).join(",")
  ).join("\n");
  if (isGrecoCsv(grecoTestText)) {
    return { rows: parseGrecoCsv(grecoTestText), vendor: "greco" };
  }

  // Find the header row
  let headerRowIdx = 0;
  for (let i = 0; i < Math.min(rawArrays.length, 10); i++) {
    const row = rawArrays[i];
    const joined = (row ?? []).join(" ").toLowerCase();
    if (joined.includes("description") || (joined.includes("item") && joined.includes("price"))) {
      headerRowIdx = i;
      break;
    }
  }

  const rows = XLSX.utils.sheet_to_json<Record<string, string | number>>(sheet, {
    defval: "",
    range: headerRowIdx,
  });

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
    const priceMatch = trimmed.match(/([\d,]+\.\d{1,2})\s*$/);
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
            content: `Extract all product items with their prices from this vendor price list text. For each item extract: itemCode, name, price (number), unit (pack size or unit of measure), brand, category.\n\nText:\n${chunk}`,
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
  if (isGrecoCsv(text)) return "greco";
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
          content: "You are a helpful assistant that matches vendor product names to a restaurant item database. Products may be in Spanish or English. Respond with valid JSON only.",
        },
        {
          role: "user",
          content: `Match each vendor item to the closest master item. Only include confident matches (>60%). Items may be in Spanish — match to English equivalents where appropriate.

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
      const mimeType = req.file.mimetype || "";

      let parsedRows: ParsedRow[] = [];
      let detectedVendor: DetectedVendor = "generic";

      // ── Image files → Martin Produce AI extraction ─────────────────────────
      const imageExts = ["jpg", "jpeg", "png", "webp", "heic", "heif"];
      const imageMimes = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];

      if (imageExts.includes(ext) || imageMimes.includes(mimeType)) {
        detectedVendor = "martin_produce";
        const imgMime = mimeType || `image/${ext === "jpg" ? "jpeg" : ext}`;
        parsedRows = await extractPricesFromImage(req.file.buffer, imgMime);

        if (!parsedRows.length) {
          return res.status(400).json({
            error: "Could not extract pricing data from this image. Make sure the photo clearly shows product names and prices.",
          });
        }
      }
      // ── PDF files ──────────────────────────────────────────────────────────
      else if (ext === "pdf") {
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
      }
      // ── Excel files ────────────────────────────────────────────────────────
      else if (ext === "xlsx" || ext === "xls") {
        const result = parseExcelBuffer(req.file.buffer);
        parsedRows = result.rows;
        detectedVendor = result.vendor;
        if (!parsedRows.length) {
          return res.status(400).json({ error: "No data rows found in Excel file." });
        }
      }
      // ── CSV/TSV/TXT files ──────────────────────────────────────────────────
      else if (ext === "csv" || ext === "txt" || ext === "tsv") {
        const text = req.file.buffer.toString("utf-8");
        detectedVendor = detectVendorFromCsv(text);

        if (detectedVendor === "sysco") {
          parsedRows = parseSyscoCsv(text);
        } else if (detectedVendor === "pfg") {
          parsedRows = parsePfgCsv(text);
        } else if (detectedVendor === "greco") {
          parsedRows = parseGrecoCsv(text);
        } else {
          const rows = parseCsvText(text);
          parsedRows = extractRows(rows);
        }
      } else {
        return res.status(400).json({ error: `Unsupported file type: .${ext}. Please upload a PDF, Excel (.xlsx/.xls), CSV, or image (JPG/PNG) file.` });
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
        pricedByWeight?: boolean;
        itemId: number;
        itemName: string;
        matchScore: number;
        matchMethod: "exact" | "fuzzy" | "llm";
        selected: boolean;
      };

      const matched: MatchedRow[] = [];
      const needsLLM: Array<{ rawName: string; price: number; rawUnit: string; rawPrice: string; rawSuPC?: string; rawBrand?: string; rawCategory?: string; rawPackSize?: string; priceType?: string; pricedByWeight?: boolean }> = [];
      const unmatched: Array<{ rawName: string; rawPrice: string; rawUnit: string; rawSuPC?: string; rawBrand?: string; rawCategory?: string; pricedByWeight?: boolean }> = [];

      for (const row of rowsWithPrice) {
        const price = row.price!;

        // Exact name match
        const exactItem = dbItems.find(
          (i) => normalise(i.name) === normalise(row.rawName)
        );
        if (exactItem) {
          matched.push({ rawName: row.rawName, rawPrice: row.rawPrice, rawUnit: row.rawUnit, rawSuPC: row.rawSuPC, rawBrand: row.rawBrand, rawCategory: row.rawCategory, rawPackSize: row.rawPackSize, price, priceType: row.priceType, pricedByWeight: row.pricedByWeight, itemId: exactItem.id, itemName: exactItem.name, matchScore: 1, matchMethod: "exact", selected: true });
          continue;
        }

        // Fuzzy token match
        const fuzzy = bestMatch(row.rawName, dbItems);
        if (fuzzy && fuzzy.score >= 0.5) {
          matched.push({ rawName: row.rawName, rawPrice: row.rawPrice, rawUnit: row.rawUnit, rawSuPC: row.rawSuPC, rawBrand: row.rawBrand, rawCategory: row.rawCategory, rawPackSize: row.rawPackSize, price, priceType: row.priceType, pricedByWeight: row.pricedByWeight, itemId: fuzzy.item.id, itemName: fuzzy.item.name, matchScore: fuzzy.score, matchMethod: "fuzzy", selected: fuzzy.score >= 0.7 });
        } else {
          needsLLM.push({ rawName: row.rawName, price, rawUnit: row.rawUnit, rawPrice: row.rawPrice, rawSuPC: row.rawSuPC, rawBrand: row.rawBrand, rawCategory: row.rawCategory, rawPackSize: row.rawPackSize, priceType: row.priceType, pricedByWeight: row.pricedByWeight });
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
            matched.push({ rawName: row.rawName, rawPrice: row.rawPrice, rawUnit: row.rawUnit, rawSuPC: row.rawSuPC, rawBrand: row.rawBrand, rawCategory: row.rawCategory, rawPackSize: row.rawPackSize, price: llm.price, priceType: row.priceType, pricedByWeight: row.pricedByWeight, itemId: llm.itemId, itemName: llm.matchedName, matchScore: 0.6, matchMethod: "llm", selected: true });
          } else {
            unmatched.push({ rawName: row.rawName, rawPrice: row.rawPrice, rawUnit: row.rawUnit, rawSuPC: row.rawSuPC, rawBrand: row.rawBrand, rawCategory: row.rawCategory, pricedByWeight: row.pricedByWeight });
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
