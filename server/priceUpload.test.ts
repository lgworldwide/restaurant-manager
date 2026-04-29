/**
 * Tests for price upload parsing helpers.
 * We test the pure utility functions extracted from priceUpload.ts
 * without spinning up the Express server.
 */
import { describe, it, expect } from "vitest";

// ─── Inline the helpers so we can test them without Express ──────────────────

function normalise(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenScore(a: string, b: string): number {
  const ta = new Set(normalise(a).split(" ").filter(Boolean));
  const tb = new Set(normalise(b).split(" ").filter(Boolean));
  if (!ta.size || !tb.size) return 0;
  let overlap = 0;
  for (const t of Array.from(ta)) if (tb.has(t)) overlap++;
  return overlap / Math.max(ta.size, tb.size);
}

interface DbItem { id: number; name: string; }

function bestMatch(raw: string, dbItems: DbItem[]): { item: DbItem; score: number } | null {
  let best: { item: DbItem; score: number } | null = null;
  for (const item of dbItems) {
    const score = tokenScore(raw, item.name);
    if (!best || score > best.score) best = { item, score };
  }
  return best && best.score >= 0.25 ? best : null;
}

function parseCsvText(text: string): Record<string, string>[] {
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
  rawSuPC?: string;
  price: number | null;
}

function extractRows(rows: Record<string, string>[]): ParsedRow[] {
  if (!rows.length) return [];
  const keys = Object.keys(rows[0]);
  const nameCol = detectCol(keys, ["product description", "description", "item description", "product name", "item name", "name", "product", "item"]) ?? keys[0];
  const priceCol = detectCol(keys, ["unit price", "case price", "each price", "price per case", "net price", "your price", "price", "cost", "amount"]);
  const unitCol = detectCol(keys, ["pack size", "unit", "uom", "pack", "size"]);
  const supcCol = detectCol(keys, ["supc", "product code", "item code", "item #", "item number", "sku", "code"]);

  const result: ParsedRow[] = [];
  for (const row of rows) {
    const rawName = (row[nameCol] ?? "").trim();
    if (!rawName) continue;
    const rawPriceStr = priceCol ? (row[priceCol] ?? "") : "";
    const rawUnit = unitCol ? (row[unitCol] ?? "") : "";
    const rawSuPC = supcCol ? (row[supcCol] ?? "") : undefined;
    const cleaned = rawPriceStr.replace(/[$,\s]/g, "");
    const price = cleaned ? parseFloat(cleaned) : null;
    result.push({ rawName, rawPrice: rawPriceStr, rawUnit, rawSuPC, price: price && price > 0 ? price : null });
  }
  return result;
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("normalise", () => {
  it("lowercases and strips punctuation", () => {
    expect(normalise("Chicken Breast (Boneless)")).toBe("chicken breast boneless");
  });
  it("collapses whitespace", () => {
    expect(normalise("  Ground   Beef  ")).toBe("ground beef");
  });
});

describe("tokenScore", () => {
  it("returns 1 for identical strings", () => {
    expect(tokenScore("chicken breast", "chicken breast")).toBe(1);
  });
  it("returns 0 for completely different strings", () => {
    expect(tokenScore("chicken", "tomato")).toBe(0);
  });
  it("returns partial score for partial overlap", () => {
    const score = tokenScore("chicken breast boneless", "chicken breast");
    expect(score).toBeGreaterThan(0.5);
    expect(score).toBeLessThan(1);
  });
  it("handles empty strings", () => {
    expect(tokenScore("", "chicken")).toBe(0);
  });
});

describe("bestMatch", () => {
  const dbItems: DbItem[] = [
    { id: 1, name: "Chicken Breast" },
    { id: 2, name: "Ground Beef" },
    { id: 3, name: "Roma Tomatoes" },
  ];

  it("finds exact match", () => {
    const result = bestMatch("Chicken Breast", dbItems);
    expect(result?.item.id).toBe(1);
    expect(result?.score).toBe(1);
  });

  it("finds close match with different casing", () => {
    const result = bestMatch("GROUND BEEF 80/20", dbItems);
    expect(result?.item.id).toBe(2);
  });

  it("returns null for completely unrelated item", () => {
    const result = bestMatch("Printer Paper", dbItems);
    expect(result).toBeNull();
  });

  it("returns null for empty string", () => {
    const result = bestMatch("", dbItems);
    expect(result).toBeNull();
  });
});

describe("parseCsvText", () => {
  it("parses comma-separated CSV", () => {
    const csv = `Name,Price,Unit\nChicken Breast,12.50,case\nGround Beef,8.75,lb`;
    const rows = parseCsvText(csv);
    expect(rows).toHaveLength(2);
    expect(rows[0]["Name"]).toBe("Chicken Breast");
    expect(rows[0]["Price"]).toBe("12.50");
  });

  it("parses tab-separated TSV", () => {
    const tsv = `Name\tPrice\nTomatoes\t2.30\nOnions\t1.50`;
    const rows = parseCsvText(tsv);
    expect(rows).toHaveLength(2);
    expect(rows[0]["Name"]).toBe("Tomatoes");
  });

  it("strips surrounding quotes from values", () => {
    const csv = `"Name","Price"\n"Chicken Breast","12.50"`;
    const rows = parseCsvText(csv);
    expect(rows[0]["Name"]).toBe("Chicken Breast");
    expect(rows[0]["Price"]).toBe("12.50");
  });

  it("returns empty array for single-line input", () => {
    expect(parseCsvText("Name,Price")).toHaveLength(0);
  });
});

describe("extractRows", () => {
  it("extracts name and price from standard Sysco-style columns", () => {
    const rows = [
      { "Product Description": "Chicken Breast", "Unit Price": "$12.50", "Pack Size": "4/5 LB" },
      { "Product Description": "Ground Beef", "Unit Price": "8.75", "Pack Size": "10 LB" },
    ];
    const result = extractRows(rows);
    expect(result).toHaveLength(2);
    expect(result[0].rawName).toBe("Chicken Breast");
    expect(result[0].price).toBe(12.50);
    expect(result[0].rawUnit).toBe("4/5 LB");
  });

  it("strips dollar signs and commas from prices", () => {
    const rows = [{ "Item Name": "Beef Tenderloin", "Price": "$1,234.56" }];
    const result = extractRows(rows);
    expect(result[0].price).toBe(1234.56);
  });

  it("sets price to null for rows with no price", () => {
    const rows = [{ "Item Name": "Unknown Item", "Price": "" }];
    const result = extractRows(rows);
    expect(result[0].price).toBeNull();
  });

  it("skips rows with empty name", () => {
    const rows = [{ "Item Name": "", "Price": "5.00" }, { "Item Name": "Tomatoes", "Price": "2.30" }];
    const result = extractRows(rows);
    expect(result).toHaveLength(1);
    expect(result[0].rawName).toBe("Tomatoes");
  });

  it("captures SUPC/product code when present", () => {
    const rows = [{ "Product Description": "Chicken", "Unit Price": "10.00", "SUPC": "1234567" }];
    const result = extractRows(rows);
    expect(result[0].rawSuPC).toBe("1234567");
  });
});

describe("detectCol", () => {
  it("finds column by partial match", () => {
    const keys = ["Product Description", "Unit Price", "Pack Size"];
    expect(detectCol(keys, ["description", "name"])).toBe("Product Description");
  });

  it("returns undefined when no match", () => {
    const keys = ["Foo", "Bar"];
    expect(detectCol(keys, ["price", "cost"])).toBeUndefined();
  });
});
