/**
 * Standalone test script — run with: node scripts/test-price-parse.mjs
 * Tests PDF and Excel parsing against the real Greco files.
 */
import { execFile } from "child_process";
import { promisify } from "util";
import { writeFile, unlink, readFile } from "fs/promises";
import { tmpdir } from "os";
import { join } from "path";
import XLSX from "xlsx";

const execFileAsync = promisify(execFile);

// ── Replicate helpers from priceUpload.ts ──────────────────────────────────

function normalise(s) {
  return s.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}

function parseLayoutText(text) {
  const rows = [];
  const lines = text.split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const priceMatch = trimmed.match(/([\d,]+\.\d{2})\s*$/);
    if (!priceMatch) continue;
    const rawPriceStr = priceMatch[1];
    const price = parseFloat(rawPriceStr.replace(/,/g, ""));
    if (!price || price <= 0) continue;
    const withoutPrice = trimmed.slice(0, trimmed.lastIndexOf(priceMatch[0])).trim();
    const grecoMatch = withoutPrice.match(/^([A-Z]{2,4})\s+(\w+)\s{2,}(.+?)\s{2,}/);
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
        rows.push({ rawName: genericMatch[2].trim(), rawPrice: rawPriceStr, rawUnit: "", rawSuPC: genericMatch[1].trim(), price });
      } else {
        rows.push({ rawName: cleaned, rawPrice: rawPriceStr, rawUnit: "", price });
      }
    }
  }
  return rows;
}

function detectCol(keys, candidates) {
  for (const c of candidates) {
    const found = keys.find((k) => k.toLowerCase().includes(c.toLowerCase()));
    if (found) return found;
  }
  return undefined;
}

function extractRows(rows) {
  if (!rows.length) return [];
  const keys = Object.keys(rows[0]);
  const nameCol = detectCol(keys, ["product description", "description", "item description", "product name", "item name", "name", "product", "item"]) ?? keys[0];
  const priceCol = detectCol(keys, ["unit price", "case price", "each price", "price per case", "net price", "your price", "price", "cost", "amount"]);
  const unitCol = detectCol(keys, ["pack size", "unit meas", "unit", "uom", "pack", "size"]);
  const supcCol = detectCol(keys, ["supc", "item number", "product code", "item code", "item #", "sku", "code"]);

  const result = [];
  for (const row of rows) {
    const rawName = (row[nameCol] ?? "").trim();
    if (!rawName) continue;
    const rawPriceStr = String(row[priceCol] ?? "").trim();
    const rawUnit = String(row[unitCol] ?? "").trim();
    const rawSuPC = supcCol ? String(row[supcCol] ?? "").trim() : undefined;
    const cleaned = rawPriceStr.replace(/[$,\s]/g, "");
    const price = cleaned ? parseFloat(cleaned) : null;
    result.push({ rawName, rawPrice: rawPriceStr, rawUnit, rawSuPC, price: price && price > 0 ? price : null });
  }
  return result;
}

function parseExcelBuffer(buf) {
  const workbook = XLSX.read(buf, { type: "buffer" });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) return [];
  const sheet = workbook.Sheets[sheetName];
  const rawArrays = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });
  let headerRowIdx = 0;
  for (let i = 0; i < Math.min(rawArrays.length, 10); i++) {
    const row = rawArrays[i];
    const joined = row.join(" ").toLowerCase();
    if (joined.includes("description") || (joined.includes("item") && joined.includes("price"))) {
      headerRowIdx = i;
      break;
    }
  }
  const rows = XLSX.utils.sheet_to_json(sheet, { defval: "", range: headerRowIdx });
  const stringRows = rows.map((r) => {
    const out = {};
    for (const [k, v] of Object.entries(r)) out[k] = String(v);
    return out;
  });
  return extractRows(stringRows);
}

// ── Tests ──────────────────────────────────────────────────────────────────

async function testPdf() {
  console.log("\n=== PDF TEST (Greco) ===");
  const buf = await readFile("/home/ubuntu/upload/OrderGuide_ProductListing-GRECO.pdf");
  const tmpIn = join(tmpdir(), `test_${Date.now()}.pdf`);
  await writeFile(tmpIn, buf);
  const { stdout } = await execFileAsync("pdftotext", ["-layout", tmpIn, "-"], { maxBuffer: 10 * 1024 * 1024 });
  await unlink(tmpIn).catch(() => {});

  const rows = parseLayoutText(stdout);
  const withPrice = rows.filter((r) => r.price > 0);

  console.log(`Total rows parsed: ${rows.length}`);
  console.log(`Rows with price: ${withPrice.length}`);
  console.log("\nFirst 10 rows:");
  withPrice.slice(0, 10).forEach((r, i) => {
    console.log(`  ${i+1}. [${r.rawSuPC}] ${r.rawName} — $${r.price} (${r.rawUnit})`);
  });
  console.log("\nLast 5 rows:");
  withPrice.slice(-5).forEach((r, i) => {
    console.log(`  ${withPrice.length - 4 + i}. [${r.rawSuPC}] ${r.rawName} — $${r.price} (${r.rawUnit})`);
  });

  // Validate
  if (withPrice.length < 100) {
    console.error(`❌ FAIL: Expected ~149 rows, got ${withPrice.length}`);
    process.exit(1);
  }
  const badPrice = withPrice.filter((r) => isNaN(r.price) || r.price <= 0);
  if (badPrice.length > 0) {
    console.error(`❌ FAIL: ${badPrice.length} rows have invalid prices`);
    process.exit(1);
  }
  console.log(`\n✅ PDF PASS: ${withPrice.length} rows with valid prices`);
}

async function testExcel() {
  console.log("\n=== EXCEL TEST ===");
  const buf = await readFile("/home/ubuntu/upload/OrderGuide_ProductListing-04-29-2026.xlsx");
  const rows = parseExcelBuffer(buf);
  const withPrice = rows.filter((r) => r.price !== null && r.price > 0);

  console.log(`Total rows parsed: ${rows.length}`);
  console.log(`Rows with price: ${withPrice.length}`);
  console.log("\nFirst 10 rows:");
  withPrice.slice(0, 10).forEach((r, i) => {
    console.log(`  ${i+1}. [${r.rawSuPC}] ${r.rawName} — $${r.price} (${r.rawUnit})`);
  });

  if (withPrice.length < 100) {
    console.error(`❌ FAIL: Expected ~149 rows, got ${withPrice.length}`);
    process.exit(1);
  }
  const badPrice = withPrice.filter((r) => isNaN(r.price) || r.price <= 0);
  if (badPrice.length > 0) {
    console.error(`❌ FAIL: ${badPrice.length} rows have invalid prices`);
    process.exit(1);
  }
  console.log(`\n✅ EXCEL PASS: ${withPrice.length} rows with valid prices`);
}

// Cross-validate: PDF and Excel should produce the same items
async function crossValidate() {
  console.log("\n=== CROSS-VALIDATION (PDF vs Excel) ===");
  const pdfBuf = await readFile("/home/ubuntu/upload/OrderGuide_ProductListing-GRECO.pdf");
  const xlsBuf = await readFile("/home/ubuntu/upload/OrderGuide_ProductListing-04-29-2026.xlsx");

  const tmpIn = join(tmpdir(), `cv_${Date.now()}.pdf`);
  await writeFile(tmpIn, pdfBuf);
  const { stdout } = await execFileAsync("pdftotext", ["-layout", tmpIn, "-"], { maxBuffer: 10 * 1024 * 1024 });
  await unlink(tmpIn).catch(() => {});

  const pdfRows = parseLayoutText(stdout).filter((r) => r.price > 0);
  const xlsRows = parseExcelBuffer(xlsBuf).filter((r) => r.price !== null && r.price > 0);

  console.log(`PDF rows: ${pdfRows.length}, Excel rows: ${xlsRows.length}`);

  // Check first 5 items match by name and price
  let matches = 0;
  for (const xr of xlsRows.slice(0, 20)) {
    const pr = pdfRows.find((r) => normalise(r.rawName) === normalise(xr.rawName));
    if (pr && Math.abs(pr.price - xr.price) < 0.01) matches++;
  }
  console.log(`Price matches (first 20 Excel items): ${matches}/20`);
  if (matches < 15) {
    console.warn(`⚠️  Only ${matches}/20 items matched between PDF and Excel — check parsing`);
  } else {
    console.log(`✅ Cross-validation PASS: ${matches}/20 items match`);
  }
}

testPdf()
  .then(() => testExcel())
  .then(() => crossValidate())
  .catch((e) => { console.error("Test error:", e); process.exit(1); });
