import { z } from "zod";
import { publicProcedure, protectedProcedure, router } from "./_core/trpc";
import {
  getAliasesForItem,
  getAliasesForVendor,
  getAllAliasesForRestaurant,
  upsertAlias,
  deleteAlias,
  autoMatchVendorItems,
  getItemsForRestaurant,
  createPriceUploadSession,
  updatePriceUploadSessionStatus,
  getRestaurantBySlug,
  getAllVendors,
  upsertPriceEntry,
  getWeekStart,
} from "./db";
import { parseSyscoCsv, parsePfgCsv, parseGrecoCsv, detectVendorFromCsv } from "./priceUpload";
import { invokeLLM } from "./_core/llm";
import { TRPCError } from "@trpc/server";

export const aliasRouter = router({
  /** Get all aliases for a restaurant, grouped by item */
  list: publicProcedure
    .input(z.object({ restaurantSlug: z.string() }))
    .query(async ({ input }) => {
      const restaurant = await getRestaurantBySlug(input.restaurantSlug);
      if (!restaurant) return [];
      return getAllAliasesForRestaurant(restaurant.id);
    }),

  /** Get aliases for a specific item */
  forItem: publicProcedure
    .input(z.object({ itemId: z.number() }))
    .query(async ({ input }) => {
      return getAliasesForItem(input.itemId);
    }),

  /** Create or update an alias */
  upsert: protectedProcedure
    .input(z.object({
      itemId: z.number(),
      vendorId: z.number(),
      vendorItemName: z.string().nullable().optional(),
      vendorItemCode: z.string().nullable().optional(),
      isPricedByWeight: z.boolean().optional(),
      packSize: z.string().nullable().optional(),
      vendorCategory: z.string().nullable().optional(),
    }))
    .mutation(async ({ input }) => {
      const id = await upsertAlias(input);
      return { success: true, aliasId: id };
    }),

  /** Delete an alias */
  delete: protectedProcedure
    .input(z.object({ aliasId: z.number() }))
    .mutation(async ({ input }) => {
      await deleteAlias(input.aliasId);
      return { success: true };
    }),

  /** Parse a vendor file and return auto-matched + unmatched items */
  parseAndMatch: protectedProcedure
    .input(z.object({
      restaurantSlug: z.string(),
      vendorId: z.number().optional(), // If not provided, auto-detect
      fileContent: z.string(), // CSV content as string
      fileName: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const restaurant = await getRestaurantBySlug(input.restaurantSlug);
      if (!restaurant) throw new TRPCError({ code: "NOT_FOUND", message: "Restaurant not found" });

      const allVendors = await getAllVendors();

      // Auto-detect vendor from file content
      let detectedVendorCode: string | null = input.vendorId
        ? allVendors.find(v => v.id === input.vendorId)?.code ?? null
        : null;

      if (!detectedVendorCode) {
        const detected = detectVendorFromCsv(input.fileContent);
        // Map detected vendor names to vendor codes
        const vendorNameToCode: Record<string, string> = { sysco: "S", pfg: "R", greco: "G", martin_produce: "M" };
        detectedVendorCode = vendorNameToCode[detected] ?? null;
      }

      if (!detectedVendorCode || detectedVendorCode === "generic") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Could not detect vendor format. Please select vendor manually." });
      }

      const detectedVendor = detectedVendorCode;

      // Parse the file based on detected vendor
      let vendorItems: Array<{ name: string; code?: string; price: number; unit?: string; packSize?: string; category?: string; isPricedByWeight?: boolean }> = [];

      const vendor = allVendors.find(v => v.code === detectedVendor);
      if (!vendor) throw new TRPCError({ code: "NOT_FOUND", message: `Vendor with code ${detectedVendor} not found` });

      switch (detectedVendor) {
        case "S": {
          const parsed = parseSyscoCsv(input.fileContent);
          vendorItems = parsed.map(p => ({
            name: p.rawName,
            code: p.rawSuPC,
            price: p.price ?? 0,
            unit: p.rawUnit ?? undefined,
            packSize: p.rawPackSize ?? undefined,
            category: p.rawCategory ?? undefined,
            isPricedByWeight: p.pricedByWeight ?? false,
          }));
          break;
        }
        case "R": {
          const parsed = parsePfgCsv(input.fileContent);
          vendorItems = parsed.map(p => ({
            name: p.rawName,
            code: p.rawSuPC,
            price: p.price ?? 0,
            unit: p.rawUnit ?? undefined,
            packSize: p.rawPackSize ?? undefined,
            category: p.rawCategory ?? undefined,
            isPricedByWeight: p.pricedByWeight ?? false,
          }));
          break;
        }
        case "G": {
          const parsed = parseGrecoCsv(input.fileContent);
          vendorItems = parsed.map(p => ({
            name: p.rawName,
            code: p.rawSuPC,
            price: p.price ?? 0,
            unit: p.rawUnit ?? undefined,
            packSize: p.rawPackSize ?? undefined,
            category: p.rawCategory ?? undefined,
            isPricedByWeight: p.pricedByWeight ?? false,
          }));
          break;
        }
        default:
          throw new TRPCError({ code: "BAD_REQUEST", message: `Unsupported vendor format: ${detectedVendor}` });
      }

      // Filter out items with no price
      vendorItems = vendorItems.filter(vi => vi.price > 0);

      // Auto-match against stored aliases
      const matchResult = await autoMatchVendorItems(vendor.id, restaurant.id, vendorItems);

      // Create upload session
      const sessionId = await createPriceUploadSession({
        restaurantId: restaurant.id,
        vendorId: vendor.id,
        fileName: input.fileName,
        itemsMatched: matchResult.matched.length,
        itemsUnmatched: matchResult.unmatched.length,
        itemsTotal: vendorItems.length,
      });

      return {
        sessionId,
        detectedVendor: detectedVendor,
        vendorId: vendor.id,
        vendorName: vendor.name,
        matched: matchResult.matched.map(m => ({
          vendorItemName: m.vendorItem.name,
          vendorItemCode: m.vendorItem.code,
          price: m.vendorItem.price,
          unit: m.vendorItem.unit,
          packSize: m.vendorItem.packSize,
          category: m.vendorItem.category,
          isPricedByWeight: m.vendorItem.isPricedByWeight,
          itemId: m.itemId,
          itemName: m.itemName,
          aliasId: m.aliasId,
          matchType: m.matchType,
        })),
        unmatched: matchResult.unmatched.map(u => ({
          vendorItemName: u.name,
          vendorItemCode: u.code,
          price: u.price,
          unit: u.unit,
          packSize: u.packSize,
          category: u.category,
          isPricedByWeight: u.isPricedByWeight,
        })),
      };
    }),

  /** Parse an image (Martin Produce) and return extracted items */
  parseImage: protectedProcedure
    .input(z.object({
      restaurantSlug: z.string(),
      imageUrl: z.string(),
      fileName: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const restaurant = await getRestaurantBySlug(input.restaurantSlug);
      if (!restaurant) throw new TRPCError({ code: "NOT_FOUND", message: "Restaurant not found" });

      const allVendors = await getAllVendors();
      const martinVendor = allVendors.find(v => v.code === "M");
      if (!martinVendor) throw new TRPCError({ code: "NOT_FOUND", message: "Martin Produce vendor not found" });

      // Use AI vision to extract products from the image
      const prompt = `You are analyzing a Martin Produce price sheet photo. This is a physical paper document that has been photographed.
The format is typically a 3-column layout with "PRODUCTO | PRECIO | TENGO | NECESITO" repeated across columns.
Products are in SPANISH (e.g. "TOMATE BOLA #1 25LB", "LECHUGA 24PZ", "AGUACATE GRANDE").
Prices are just numbers (no $ sign).

Extract ALL products and their prices from this image.
Return a JSON array of objects with fields:
- "name": product name exactly as shown (Spanish)
- "price": numeric price value
- "unit": unit if visible (e.g. "25LB", "24PZ", "CAJA") or null

Return ONLY the JSON array, no other text.`;

      const response = await invokeLLM({
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: prompt },
              { type: "image_url", image_url: { url: input.imageUrl, detail: "high" } },
            ],
          },
        ],
      });

      const rawContent = response.choices[0]?.message?.content;
      const content = typeof rawContent === "string" ? rawContent : "[]";
      let extracted: Array<{ name: string; price: number; unit?: string | null }> = [];
      try {
        const cleaned = content.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
        extracted = JSON.parse(cleaned);
      } catch {
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Failed to parse AI response from image" });
      }

      // Convert to vendor items format
      const vendorItems = extracted
        .filter(e => e.name && e.price > 0)
        .map(e => ({
          name: e.name,
          price: e.price,
          unit: e.unit ?? undefined,
          isPricedByWeight: false,
        }));

      // Auto-match against stored aliases
      const matchResult = await autoMatchVendorItems(martinVendor.id, restaurant.id, vendorItems);

      const sessionId = await createPriceUploadSession({
        restaurantId: restaurant.id,
        vendorId: martinVendor.id,
        fileName: input.fileName,
        itemsMatched: matchResult.matched.length,
        itemsUnmatched: matchResult.unmatched.length,
        itemsTotal: vendorItems.length,
      });

      return {
        sessionId,
        detectedVendor: "M",
        vendorId: martinVendor.id,
        vendorName: martinVendor.name,
        matched: matchResult.matched.map(m => ({
          vendorItemName: m.vendorItem.name,
          vendorItemCode: m.vendorItem.code,
          price: m.vendorItem.price,
          unit: m.vendorItem.unit,
          itemId: m.itemId,
          itemName: m.itemName,
          aliasId: m.aliasId,
          matchType: m.matchType,
        })),
        unmatched: matchResult.unmatched.map(u => ({
          vendorItemName: u.name,
          vendorItemCode: u.code,
          price: u.price,
          unit: u.unit,
        })),
      };
    }),

  /** Confirm matched items: save prices and update aliases */
  confirmMatches: protectedProcedure
    .input(z.object({
      restaurantSlug: z.string(),
      sessionId: z.number(),
      vendorId: z.number(),
      weekOf: z.string(),
      // Items that were matched and confirmed
      confirmedMatches: z.array(z.object({
        itemId: z.number(),
        vendorItemName: z.string(),
        vendorItemCode: z.string().nullable().optional(),
        price: z.number(),
        unit: z.string().nullable().optional(),
        packSize: z.string().nullable().optional(),
        category: z.string().nullable().optional(),
        isPricedByWeight: z.boolean().optional(),
      })),
      // Unmatched items that user manually linked to existing items
      manualLinks: z.array(z.object({
        itemId: z.number(),
        vendorItemName: z.string(),
        vendorItemCode: z.string().nullable().optional(),
        price: z.number(),
        unit: z.string().nullable().optional(),
        packSize: z.string().nullable().optional(),
        category: z.string().nullable().optional(),
        isPricedByWeight: z.boolean().optional(),
      })),
      // New items to create from unmatched vendor items
      newItems: z.array(z.object({
        name: z.string(),
        category: z.string().nullable().optional(),
        unit: z.string().nullable().optional(),
        vendorItemName: z.string(),
        vendorItemCode: z.string().nullable().optional(),
        price: z.number(),
        packSize: z.string().nullable().optional(),
        isPricedByWeight: z.boolean().optional(),
      })),
    }))
    .mutation(async ({ input }) => {
      const restaurant = await getRestaurantBySlug(input.restaurantSlug);
      if (!restaurant) throw new TRPCError({ code: "NOT_FOUND", message: "Restaurant not found" });

      const weekOf = new Date(input.weekOf);
      let pricesSaved = 0;
      let aliasesCreated = 0;

      // Process confirmed matches - save prices and update aliases
      for (const match of input.confirmedMatches) {
        // Save price
        await upsertPriceEntry({
          itemId: match.itemId,
          vendorId: input.vendorId,
          restaurantId: restaurant.id,
          price: match.price.toFixed(4),
          unit: match.unit ?? undefined,
          weekOf,
          entryMethod: "bulk_paste",
        });
        pricesSaved++;

        // Update alias (remember this match for future)
        await upsertAlias({
          itemId: match.itemId,
          vendorId: input.vendorId,
          vendorItemName: match.vendorItemName,
          vendorItemCode: match.vendorItemCode ?? null,
          isPricedByWeight: match.isPricedByWeight,
          packSize: match.packSize ?? null,
          vendorCategory: match.category ?? null,
        });
        aliasesCreated++;
      }

      // Process manual links - same as confirmed matches
      for (const link of input.manualLinks) {
        await upsertPriceEntry({
          itemId: link.itemId,
          vendorId: input.vendorId,
          restaurantId: restaurant.id,
          price: link.price.toFixed(4),
          unit: link.unit ?? undefined,
          weekOf,
          entryMethod: "bulk_paste",
        });
        pricesSaved++;

        await upsertAlias({
          itemId: link.itemId,
          vendorId: input.vendorId,
          vendorItemName: link.vendorItemName,
          vendorItemCode: link.vendorItemCode ?? null,
          isPricedByWeight: link.isPricedByWeight,
          packSize: link.packSize ?? null,
          vendorCategory: link.category ?? null,
        });
        aliasesCreated++;
      }

      // Process new items - create item then alias + price
      const { items: itemsTable } = await import("../drizzle/schema");
      const { getDb } = await import("./db");
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      for (const newItem of input.newItems) {
        const result = await db.insert(itemsTable).values({
          restaurantId: restaurant.id,
          name: newItem.name,
          category: newItem.category ?? null,
          unit: newItem.unit ?? null,
          isActive: true,
          sortOrder: 0,
        });
        const newItemId = result[0].insertId;

        await upsertPriceEntry({
          itemId: newItemId,
          vendorId: input.vendorId,
          restaurantId: restaurant.id,
          price: newItem.price.toFixed(4),
          unit: newItem.unit ?? undefined,
          weekOf,
          entryMethod: "bulk_paste",
        });
        pricesSaved++;

        await upsertAlias({
          itemId: newItemId,
          vendorId: input.vendorId,
          vendorItemName: newItem.vendorItemName,
          vendorItemCode: newItem.vendorItemCode ?? null,
          isPricedByWeight: newItem.isPricedByWeight,
          packSize: newItem.packSize ?? null,
          vendorCategory: newItem.category ?? null,
        });
        aliasesCreated++;
      }

      // Update session status
      await updatePriceUploadSessionStatus(input.sessionId, "confirmed");

      return { success: true, pricesSaved, aliasesCreated };
    }),

  /** Cancel an upload session */
  cancelSession: protectedProcedure
    .input(z.object({ sessionId: z.number() }))
    .mutation(async ({ input }) => {
      await updatePriceUploadSessionStatus(input.sessionId, "cancelled");
      return { success: true };
    }),

  /** Get all items for a restaurant (for manual linking UI) */
  allItems: publicProcedure
    .input(z.object({ restaurantSlug: z.string() }))
    .query(async ({ input }) => {
      const restaurant = await getRestaurantBySlug(input.restaurantSlug);
      if (!restaurant) return [];
      return getItemsForRestaurant(restaurant.id);
    }),
});
