import type { Express } from "express";
import multer from "multer";
import * as XLSX from "xlsx";
import { getDb } from "./db";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 16 * 1024 * 1024 },
});

export function registerInventoryUploadRoutes(app: Express) {
  // ─── Preview: parse spreadsheet and return matched items ───────────────────
  app.post("/api/inventory/upload-preview", upload.single("file"), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file provided" });
      }

      const restaurantSlug = req.body?.restaurantSlug || "sangrias";

      // Parse file (Excel or CSV)
      let rows: Record<string, string>[] = [];
      const fileName = req.file.originalname || "upload";
      const ext = fileName.toLowerCase().split(".").pop();

      if (ext === "csv" || ext === "txt") {
        const text = req.file.buffer.toString("utf-8");
        const lines = text.split("\n").filter(l => l.trim());
        if (lines.length < 2) {
          return res.status(400).json({ error: "File is empty or has no data rows" });
        }
        const headers = lines[0].split(",").map(h => h.trim().replace(/^"|"$/g, ""));
        for (let i = 1; i < lines.length; i++) {
          const values = lines[i].split(",").map(v => v.trim().replace(/^"|"$/g, ""));
          const row: Record<string, string> = {};
          headers.forEach((h, idx) => { row[h] = values[idx] || ""; });
          rows.push(row);
        }
      } else {
        // Excel file
        const workbook = XLSX.read(req.file.buffer, { type: "buffer" });
        const sheetName = workbook.SheetNames[0];
        if (!sheetName) {
          return res.status(400).json({ error: "No sheets found in workbook" });
        }
        const sheet = workbook.Sheets[sheetName];
        rows = XLSX.utils.sheet_to_json(sheet, { defval: "" }) as Record<string, string>[];
      }

      if (rows.length === 0) {
        return res.status(400).json({ error: "No data rows found" });
      }

      // Auto-detect columns for item name and quantity
      const allKeys = Object.keys(rows[0]);
      const nameCol = allKeys.find(k => {
        const kl = k.toLowerCase();
        return kl === "item" || kl === "name" || kl === "item name" || kl === "product" || kl === "product name" || kl === "description" || kl === "item_name";
      }) || allKeys[0];

      const qtyCol = allKeys.find(k => {
        const kl = k.toLowerCase();
        return kl === "quantity" || kl === "qty" || kl === "count" || kl === "stock" || kl === "on hand" || kl === "on_hand" || kl === "current stock" || kl === "current_stock" || kl === "amount";
      }) || allKeys[1];

      const categoryCol = allKeys.find(k => {
        const kl = k.toLowerCase();
        return kl === "category" || kl === "type" || kl === "group";
      });

      const unitCol = allKeys.find(k => {
        const kl = k.toLowerCase();
        return kl === "unit" || kl === "uom" || kl === "unit of measure" || kl === "unit_of_measure";
      });

      // Get existing inventory items for matching
      const db = await getDb();
      if (!db) {
        return res.status(500).json({ error: "Database unavailable" });
      }
      const { inventoryItems } = await import("../drizzle/schema");
      const { eq } = await import("drizzle-orm");
      const existingItems = await db.select().from(inventoryItems)
        .where(eq(inventoryItems.restaurantSlug, restaurantSlug));

      // Build name → item lookup (case-insensitive, trimmed)
      const itemMap = new Map<string, typeof existingItems[0]>();
      for (const item of existingItems) {
        itemMap.set(item.name.toLowerCase().trim(), item);
      }

      // Match rows to inventory items
      const matched: {
        rowIndex: number;
        spreadsheetName: string;
        matchedItemId: number | null;
        matchedItemName: string | null;
        currentStock: string;
        newQuantity: number;
        category: string | null;
        unit: string | null;
        isNew: boolean;
      }[] = [];

      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const rawName = String(row[nameCol!] || "").trim();
        if (!rawName) continue;

        const rawQty = String(row[qtyCol!] || "0").replace(/[^0-9.\-]/g, "");
        const qty = parseFloat(rawQty) || 0;
        const cat = categoryCol ? String(row[categoryCol] || "").trim() : null;
        const unit = unitCol ? String(row[unitCol] || "").trim() : null;

        // Try exact match first, then fuzzy
        let match = itemMap.get(rawName.toLowerCase().trim());
        if (!match) {
      // Try partial match
        for (const [key, item] of Array.from(itemMap.entries())) {
            if (key.includes(rawName.toLowerCase()) || rawName.toLowerCase().includes(key)) {
              match = item;
              break;
            }
          }
        }

        matched.push({
          rowIndex: i,
          spreadsheetName: rawName,
          matchedItemId: match?.id ?? null,
          matchedItemName: match?.name ?? null,
          currentStock: match ? String(match.currentStock) : "0",
          newQuantity: qty,
          category: cat,
          unit: unit,
          isNew: !match,
        });
      }

      return res.json({
        success: true,
        fileName,
        totalRows: rows.length,
        columns: { name: nameCol, quantity: qtyCol, category: categoryCol, unit: unitCol },
        allColumns: allKeys,
        matched,
        matchedCount: matched.filter(m => m.matchedItemId).length,
        unmatchedCount: matched.filter(m => !m.matchedItemId).length,
      });
    } catch (err: any) {
      console.error("Inventory upload preview error:", err);
      return res.status(500).json({ error: err.message || "Failed to parse file" });
    }
  });

  // ─── Confirm: apply quantity updates from spreadsheet ──────────────────────
  app.post("/api/inventory/upload-confirm", async (req, res) => {
    try {
      const { restaurantSlug, fileName, uploadedByName, items: updateItems, createNew } = req.body;

      if (!restaurantSlug || !updateItems || !Array.isArray(updateItems)) {
        return res.status(400).json({ error: "Missing required fields" });
      }

      const db = await getDb();
      if (!db) {
        return res.status(500).json({ error: "Database unavailable" });
      }
      const { inventoryItems, inventoryCounts, inventoryUploads } = await import("../drizzle/schema");
      const { eq } = await import("drizzle-orm");

      let updatedCount = 0;
      let createdCount = 0;

      // Update existing items
      for (const item of updateItems) {
        if (item.matchedItemId && item.newQuantity !== undefined) {
          // Record count in history
          await db.insert(inventoryCounts).values({
            inventoryItemId: item.matchedItemId,
            countedByUserId: null,
            countDate: new Date(),
            countedQuantity: String(item.newQuantity),
            notes: `Spreadsheet upload: ${fileName}`,
          });

          // Update current stock
          await db.update(inventoryItems).set({
            currentStock: String(item.newQuantity),
            lastCountDate: new Date(),
          }).where(eq(inventoryItems.id, item.matchedItemId));

          updatedCount++;
        }
      }

      // Create new items if requested
      if (createNew && Array.isArray(createNew)) {
        for (const newItem of createNew) {
          if (newItem.name) {
            await db.insert(inventoryItems).values({
              restaurantSlug,
              name: newItem.name,
              category: newItem.category || "Uncategorized",
              currentStock: String(newItem.quantity || 0),
              parLevel: "0",
              reorderPoint: "0",
              unitOfMeasure: newItem.unit || "each",
              lastCountDate: new Date(),
            });
            createdCount++;
          }
        }
      }

      // Record the upload in history
      const [uploadResult] = await db.insert(inventoryUploads).values({
        restaurantSlug,
        uploadedByName: uploadedByName || "Unknown",
        fileName: fileName || "upload",
        itemsUpdated: updatedCount,
        itemsCreated: createdCount,
        totalRows: updateItems.length + (createNew?.length || 0),
      });

      return res.json({
        success: true,
        uploadId: uploadResult.insertId,
        updatedCount,
        createdCount,
      });
    } catch (err: any) {
      console.error("Inventory upload confirm error:", err);
      return res.status(500).json({ error: err.message || "Failed to apply updates" });
    }
  });
}
