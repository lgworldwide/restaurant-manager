import { z } from "zod";
import { protectedProcedure, managerProcedure, router } from "./_core/trpc";
import { getDb } from "./db";
import { TRPCError } from "@trpc/server";

export const inventoryRouter = router({
  // ─── Inventory Items CRUD ──────────────────────────────────────────────────
  list: protectedProcedure
    .input(z.object({
      restaurantSlug: z.string(),
      category: z.string().optional(),
      search: z.string().optional(),
      belowPar: z.boolean().optional(),
    }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) return [];
      const { inventoryItems } = await import("../drizzle/schema");
      const { eq, and, asc } = await import("drizzle-orm");
      let rows = await db.select().from(inventoryItems)
        .where(eq(inventoryItems.restaurantSlug, input.restaurantSlug))
        .orderBy(asc(inventoryItems.category), asc(inventoryItems.name));
      if (input.category) rows = rows.filter(r => r.category === input.category);
      if (input.search) {
        const s = input.search.toLowerCase();
        rows = rows.filter(r => r.name.toLowerCase().includes(s) || r.category.toLowerCase().includes(s));
      }
      if (input.belowPar) rows = rows.filter(r => Number(r.currentStock) < Number(r.reorderPoint));
      return rows;
    }),

  getById: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) return null;
      const { inventoryItems } = await import("../drizzle/schema");
      const { eq } = await import("drizzle-orm");
      const [item] = await db.select().from(inventoryItems).where(eq(inventoryItems.id, input.id));
      return item ?? null;
    }),

  create: managerProcedure
    .input(z.object({
      restaurantSlug: z.string(),
      name: z.string().min(1),
      category: z.string().min(1),
      currentStock: z.number().min(0).default(0),
      parLevel: z.number().min(0),
      reorderPoint: z.number().min(0),
      unitOfMeasure: z.string().min(1),
      preferredVendor: z.string().optional(),
      vendorItemCode: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const { inventoryItems } = await import("../drizzle/schema");
      const [result] = await db.insert(inventoryItems).values({
        restaurantSlug: input.restaurantSlug,
        name: input.name,
        category: input.category,
        currentStock: String(input.currentStock),
        parLevel: String(input.parLevel),
        reorderPoint: String(input.reorderPoint),
        unitOfMeasure: input.unitOfMeasure,
        preferredVendor: input.preferredVendor || null,
        vendorItemCode: input.vendorItemCode || null,
      });
      return { id: result.insertId };
    }),

  update: managerProcedure
    .input(z.object({
      id: z.number(),
      name: z.string().optional(),
      category: z.string().optional(),
      currentStock: z.number().optional(),
      parLevel: z.number().optional(),
      reorderPoint: z.number().optional(),
      unitOfMeasure: z.string().optional(),
      preferredVendor: z.string().optional(),
      vendorItemCode: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const { inventoryItems } = await import("../drizzle/schema");
      const { eq } = await import("drizzle-orm");
      const updates: any = {};
      if (input.name !== undefined) updates.name = input.name;
      if (input.category !== undefined) updates.category = input.category;
      if (input.currentStock !== undefined) updates.currentStock = String(input.currentStock);
      if (input.parLevel !== undefined) updates.parLevel = String(input.parLevel);
      if (input.reorderPoint !== undefined) updates.reorderPoint = String(input.reorderPoint);
      if (input.unitOfMeasure !== undefined) updates.unitOfMeasure = input.unitOfMeasure;
      if (input.preferredVendor !== undefined) updates.preferredVendor = input.preferredVendor || null;
      if (input.vendorItemCode !== undefined) updates.vendorItemCode = input.vendorItemCode || null;
      await db.update(inventoryItems).set(updates).where(eq(inventoryItems.id, input.id));
      return { success: true };
    }),

  delete: managerProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const { inventoryItems } = await import("../drizzle/schema");
      const { eq } = await import("drizzle-orm");
      await db.delete(inventoryItems).where(eq(inventoryItems.id, input.id));
      return { success: true };
    }),

  getCategories: protectedProcedure
    .input(z.object({ restaurantSlug: z.string() }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) return [];
      const { inventoryItems } = await import("../drizzle/schema");
      const { eq } = await import("drizzle-orm");
      const rows = await db.select({ category: inventoryItems.category })
        .from(inventoryItems)
        .where(eq(inventoryItems.restaurantSlug, input.restaurantSlug));
      return Array.from(new Set(rows.map(r => r.category))).sort();
    }),

  // ─── Inventory Counts ──────────────────────────────────────────────────────
  recordCount: protectedProcedure
    .input(z.object({
      inventoryItemId: z.number(),
      countedQuantity: z.number().min(0),
      notes: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const { inventoryCounts, inventoryItems } = await import("../drizzle/schema");
      const { eq } = await import("drizzle-orm");
      // Insert count record
      await db.insert(inventoryCounts).values({
        inventoryItemId: input.inventoryItemId,
        countedByUserId: ctx.user?.id ?? null,
        countDate: new Date(),
        countedQuantity: String(input.countedQuantity),
        notes: input.notes || null,
      });
      // Update current stock on the item
      await db.update(inventoryItems).set({
        currentStock: String(input.countedQuantity),
        lastCountDate: new Date(),
      }).where(eq(inventoryItems.id, input.inventoryItemId));
      return { success: true };
    }),

  recordBulkCount: protectedProcedure
    .input(z.object({
      counts: z.array(z.object({
        inventoryItemId: z.number(),
        countedQuantity: z.number().min(0),
        notes: z.string().optional(),
      })),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const { inventoryCounts, inventoryItems } = await import("../drizzle/schema");
      const { eq } = await import("drizzle-orm");
      for (const c of input.counts) {
        await db.insert(inventoryCounts).values({
          inventoryItemId: c.inventoryItemId,
          countedByUserId: ctx.user?.id ?? null,
          countDate: new Date(),
          countedQuantity: String(c.countedQuantity),
          notes: c.notes || null,
        });
        await db.update(inventoryItems).set({
          currentStock: String(c.countedQuantity),
          lastCountDate: new Date(),
        }).where(eq(inventoryItems.id, c.inventoryItemId));
      }
      return { success: true, count: input.counts.length };
    }),

  getCountHistory: protectedProcedure
    .input(z.object({
      inventoryItemId: z.number().optional(),
      restaurantSlug: z.string().optional(),
      limit: z.number().min(1).max(200).default(50),
    }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) return [];
      const { inventoryCounts, inventoryItems, users } = await import("../drizzle/schema");
      const { eq, desc } = await import("drizzle-orm");
      let query = db.select({
        id: inventoryCounts.id,
        inventoryItemId: inventoryCounts.inventoryItemId,
        itemName: inventoryItems.name,
        itemCategory: inventoryItems.category,
        countedQuantity: inventoryCounts.countedQuantity,
        countDate: inventoryCounts.countDate,
        notes: inventoryCounts.notes,
        countedByName: users.name,
      })
        .from(inventoryCounts)
        .leftJoin(inventoryItems, eq(inventoryCounts.inventoryItemId, inventoryItems.id))
        .leftJoin(users, eq(inventoryCounts.countedByUserId, users.id))
        .orderBy(desc(inventoryCounts.countDate))
        .limit(input.limit);
      const rows = await query;
      if (input.inventoryItemId) return rows.filter(r => r.inventoryItemId === input.inventoryItemId);
      if (input.restaurantSlug) {
        // Filter by restaurant through the inventory item
        const itemIds = new Set(
          (await db.select({ id: inventoryItems.id }).from(inventoryItems)
            .where(eq(inventoryItems.restaurantSlug, input.restaurantSlug)))
            .map(r => r.id)
        );
        return rows.filter(r => itemIds.has(r.inventoryItemId));
      }
      return rows;
    }),

  // ─── Smart Order Generation ────────────────────────────────────────────────
  generateSuggestedOrder: managerProcedure
    .input(z.object({ restaurantSlug: z.string() }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const { inventoryItems, vendorRebatePrograms, vendorVolumeIncentives, vendorTieredPricing, vendorPromotionalDeals, vendorMinimumRequirements } = await import("../drizzle/schema");
      const { eq, and } = await import("drizzle-orm");

      // Get items below reorder point
      const allItems = await db.select().from(inventoryItems)
        .where(eq(inventoryItems.restaurantSlug, input.restaurantSlug));
      const needsReorder = allItems.filter(item =>
        Number(item.currentStock) <= Number(item.reorderPoint)
      );

      // Get vendor programs
      const rebates = await db.select().from(vendorRebatePrograms)
        .where(eq(vendorRebatePrograms.isActive, true));
      const volumeIncentives = await db.select().from(vendorVolumeIncentives)
        .where(eq(vendorVolumeIncentives.isActive, true));
      const tieredPricing = await db.select().from(vendorTieredPricing);
      const promos = await db.select().from(vendorPromotionalDeals)
        .where(eq(vendorPromotionalDeals.isActive, true));
      const minimums = await db.select().from(vendorMinimumRequirements)
        .where(eq(vendorMinimumRequirements.isActive, true));

      // Group items by vendor
      const vendorOrders: Record<string, {
        items: typeof needsReorder;
        totalEstimated: number;
        rebateOpportunities: any[];
        volumeIncentiveAlerts: any[];
        promoDeals: any[];
        minimumMet: boolean;
        minimumRequired: number;
      }> = {};

      for (const item of needsReorder) {
        const vendor = item.preferredVendor || "Unassigned";
        if (!vendorOrders[vendor]) {
          vendorOrders[vendor] = {
            items: [],
            totalEstimated: 0,
            rebateOpportunities: [],
            volumeIncentiveAlerts: [],
            promoDeals: [],
            minimumMet: true,
            minimumRequired: 0,
          };
        }
        const orderQty = Number(item.parLevel) - Number(item.currentStock);
        vendorOrders[vendor].items.push({ ...item, currentStock: String(orderQty) }); // reuse currentStock as orderQty
      }

      // Check rebate thresholds
      for (const rebate of rebates) {
        const vendorKey = String(rebate.vendorId);
        if (vendorOrders[vendorKey]) {
          const currentSpend = vendorOrders[vendorKey].totalEstimated;
          const threshold = Number(rebate.qualifyingMinimumSpend);
          if (currentSpend < threshold) {
            vendorOrders[vendorKey].rebateOpportunities.push({
              rebatePercentage: Number(rebate.rebatePercentage),
              threshold,
              currentSpend,
              gap: threshold - currentSpend,
              potentialSavings: threshold * Number(rebate.rebatePercentage) / 100,
            });
          }
        }
      }

      // Check volume incentives
      for (const vi of volumeIncentives) {
        const vendorKey = String(vi.vendorId);
        if (vendorOrders[vendorKey]) {
          vendorOrders[vendorKey].volumeIncentiveAlerts.push({
            productName: vi.productName,
            requiredQuantity: Number(vi.requiredQuantity),
            freeProduct: vi.freeProductReceived,
            expirationDate: vi.dealExpirationDate,
          });
        }
      }

      // Check active promos
      const today = new Date().toISOString().slice(0, 10);
      for (const promo of promos) {
        if (promo.startDate <= today && promo.endDate >= today) {
          const vendorKey = String(promo.vendorId);
          if (vendorOrders[vendorKey]) {
            vendorOrders[vendorKey].promoDeals.push({
              description: promo.dealDescription,
              products: JSON.parse(promo.productNames || "[]"),
              discountAmount: promo.discountAmount ? Number(promo.discountAmount) : null,
              discountPercentage: promo.discountPercentage ? Number(promo.discountPercentage) : null,
            });
          }
        }
      }

      // Check minimums
      for (const min of minimums) {
        const vendorKey = String(min.vendorId);
        if (vendorOrders[vendorKey]) {
          vendorOrders[vendorKey].minimumRequired = Number(min.minimumValue);
          vendorOrders[vendorKey].minimumMet =
            vendorOrders[vendorKey].totalEstimated >= Number(min.minimumValue);
        }
      }

      return {
        restaurantSlug: input.restaurantSlug,
        generatedAt: new Date().toISOString(),
        totalItemsNeedingReorder: needsReorder.length,
        vendorOrders,
      };
    }),

  // ─── Vendor Programs CRUD ──────────────────────────────────────────────────
  listRebatePrograms: protectedProcedure
    .input(z.object({ vendorId: z.number().optional() }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) return [];
      const { vendorRebatePrograms } = await import("../drizzle/schema");
      const { eq } = await import("drizzle-orm");
      if (input.vendorId) {
        return db.select().from(vendorRebatePrograms).where(eq(vendorRebatePrograms.vendorId, input.vendorId));
      }
      return db.select().from(vendorRebatePrograms);
    }),

  createRebateProgram: managerProcedure
    .input(z.object({
      vendorId: z.number(),
      rebatePercentage: z.number().min(0).max(100),
      qualifyingMinimumSpend: z.number().min(0),
      qualifyingCategories: z.string().optional(),
      trackingPeriod: z.enum(["week", "month", "quarter"]),
      startDate: z.string(),
      endDate: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const { vendorRebatePrograms } = await import("../drizzle/schema");
      const [result] = await db.insert(vendorRebatePrograms).values({
        vendorId: input.vendorId,
        rebatePercentage: String(input.rebatePercentage),
        qualifyingMinimumSpend: String(input.qualifyingMinimumSpend),
        qualifyingCategories: input.qualifyingCategories || null,
        trackingPeriod: input.trackingPeriod,
        startDate: input.startDate,
        endDate: input.endDate || null,
      });
      return { id: result.insertId };
    }),

  updateRebateProgram: managerProcedure
    .input(z.object({
      id: z.number(),
      rebatePercentage: z.number().optional(),
      qualifyingMinimumSpend: z.number().optional(),
      qualifyingCategories: z.string().optional(),
      trackingPeriod: z.enum(["week", "month", "quarter"]).optional(),
      startDate: z.string().optional(),
      endDate: z.string().optional(),
      isActive: z.boolean().optional(),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const { vendorRebatePrograms } = await import("../drizzle/schema");
      const { eq } = await import("drizzle-orm");
      const updates: any = {};
      if (input.rebatePercentage !== undefined) updates.rebatePercentage = String(input.rebatePercentage);
      if (input.qualifyingMinimumSpend !== undefined) updates.qualifyingMinimumSpend = String(input.qualifyingMinimumSpend);
      if (input.qualifyingCategories !== undefined) updates.qualifyingCategories = input.qualifyingCategories;
      if (input.trackingPeriod !== undefined) updates.trackingPeriod = input.trackingPeriod;
      if (input.startDate !== undefined) updates.startDate = input.startDate;
      if (input.endDate !== undefined) updates.endDate = input.endDate;
      if (input.isActive !== undefined) updates.isActive = input.isActive;
      await db.update(vendorRebatePrograms).set(updates).where(eq(vendorRebatePrograms.id, input.id));
      return { success: true };
    }),

  deleteRebateProgram: managerProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const { vendorRebatePrograms } = await import("../drizzle/schema");
      const { eq } = await import("drizzle-orm");
      await db.delete(vendorRebatePrograms).where(eq(vendorRebatePrograms.id, input.id));
      return { success: true };
    }),

  listVolumeIncentives: protectedProcedure
    .input(z.object({ vendorId: z.number().optional() }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) return [];
      const { vendorVolumeIncentives } = await import("../drizzle/schema");
      const { eq } = await import("drizzle-orm");
      if (input.vendorId) {
        return db.select().from(vendorVolumeIncentives).where(eq(vendorVolumeIncentives.vendorId, input.vendorId));
      }
      return db.select().from(vendorVolumeIncentives);
    }),

  createVolumeIncentive: managerProcedure
    .input(z.object({
      vendorId: z.number(),
      productName: z.string().min(1),
      requiredQuantity: z.number().min(1),
      requiredUnit: z.string().min(1),
      freeProductReceived: z.string().min(1),
      dealExpirationDate: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const { vendorVolumeIncentives } = await import("../drizzle/schema");
      const [result] = await db.insert(vendorVolumeIncentives).values({
        vendorId: input.vendorId,
        productName: input.productName,
        requiredQuantity: String(input.requiredQuantity),
        requiredUnit: input.requiredUnit,
        freeProductReceived: input.freeProductReceived,
        dealExpirationDate: input.dealExpirationDate || null,
      });
      return { id: result.insertId };
    }),

  updateVolumeIncentive: managerProcedure
    .input(z.object({
      id: z.number(),
      productName: z.string().optional(),
      requiredQuantity: z.number().optional(),
      requiredUnit: z.string().optional(),
      freeProductReceived: z.string().optional(),
      dealExpirationDate: z.string().optional(),
      isActive: z.boolean().optional(),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const { vendorVolumeIncentives } = await import("../drizzle/schema");
      const { eq } = await import("drizzle-orm");
      const updates: any = {};
      if (input.productName !== undefined) updates.productName = input.productName;
      if (input.requiredQuantity !== undefined) updates.requiredQuantity = String(input.requiredQuantity);
      if (input.requiredUnit !== undefined) updates.requiredUnit = input.requiredUnit;
      if (input.freeProductReceived !== undefined) updates.freeProductReceived = input.freeProductReceived;
      if (input.dealExpirationDate !== undefined) updates.dealExpirationDate = input.dealExpirationDate;
      if (input.isActive !== undefined) updates.isActive = input.isActive;
      await db.update(vendorVolumeIncentives).set(updates).where(eq(vendorVolumeIncentives.id, input.id));
      return { success: true };
    }),

  deleteVolumeIncentive: managerProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const { vendorVolumeIncentives } = await import("../drizzle/schema");
      const { eq } = await import("drizzle-orm");
      await db.delete(vendorVolumeIncentives).where(eq(vendorVolumeIncentives.id, input.id));
      return { success: true };
    }),

  listTieredPricing: protectedProcedure
    .input(z.object({ vendorId: z.number().optional() }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) return [];
      const { vendorTieredPricing } = await import("../drizzle/schema");
      const { eq } = await import("drizzle-orm");
      if (input.vendorId) {
        return db.select().from(vendorTieredPricing).where(eq(vendorTieredPricing.vendorId, input.vendorId));
      }
      return db.select().from(vendorTieredPricing);
    }),

  createTieredPricing: managerProcedure
    .input(z.object({
      vendorId: z.number(),
      productName: z.string().min(1),
      tierThresholds: z.string(), // JSON string
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const { vendorTieredPricing } = await import("../drizzle/schema");
      const [result] = await db.insert(vendorTieredPricing).values({
        vendorId: input.vendorId,
        productName: input.productName,
        tierThresholds: input.tierThresholds,
      });
      return { id: result.insertId };
    }),

  updateTieredPricing: managerProcedure
    .input(z.object({
      id: z.number(),
      productName: z.string().optional(),
      tierThresholds: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const { vendorTieredPricing } = await import("../drizzle/schema");
      const { eq } = await import("drizzle-orm");
      const updates: any = {};
      if (input.productName !== undefined) updates.productName = input.productName;
      if (input.tierThresholds !== undefined) updates.tierThresholds = input.tierThresholds;
      await db.update(vendorTieredPricing).set(updates).where(eq(vendorTieredPricing.id, input.id));
      return { success: true };
    }),

  deleteTieredPricing: managerProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const { vendorTieredPricing } = await import("../drizzle/schema");
      const { eq } = await import("drizzle-orm");
      await db.delete(vendorTieredPricing).where(eq(vendorTieredPricing.id, input.id));
      return { success: true };
    }),

  listPromotionalDeals: protectedProcedure
    .input(z.object({ vendorId: z.number().optional(), activeOnly: z.boolean().optional() }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) return [];
      const { vendorPromotionalDeals } = await import("../drizzle/schema");
      const { eq } = await import("drizzle-orm");
      let rows = await db.select().from(vendorPromotionalDeals);
      if (input.vendorId) rows = rows.filter(r => r.vendorId === input.vendorId);
      if (input.activeOnly) {
        const today = new Date().toISOString().slice(0, 10);
        rows = rows.filter(r => r.isActive && r.startDate <= today && r.endDate >= today);
      }
      return rows;
    }),

  createPromotionalDeal: managerProcedure
    .input(z.object({
      vendorId: z.number(),
      productNames: z.string(), // JSON array
      dealDescription: z.string().min(1),
      discountAmount: z.number().optional(),
      discountPercentage: z.number().optional(),
      startDate: z.string(),
      endDate: z.string(),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const { vendorPromotionalDeals } = await import("../drizzle/schema");
      const [result] = await db.insert(vendorPromotionalDeals).values({
        vendorId: input.vendorId,
        productNames: input.productNames,
        dealDescription: input.dealDescription,
        discountAmount: input.discountAmount ? String(input.discountAmount) : null,
        discountPercentage: input.discountPercentage ? String(input.discountPercentage) : null,
        startDate: input.startDate,
        endDate: input.endDate,
      });
      return { id: result.insertId };
    }),

  updatePromotionalDeal: managerProcedure
    .input(z.object({
      id: z.number(),
      productNames: z.string().optional(),
      dealDescription: z.string().optional(),
      discountAmount: z.number().optional(),
      discountPercentage: z.number().optional(),
      startDate: z.string().optional(),
      endDate: z.string().optional(),
      isActive: z.boolean().optional(),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const { vendorPromotionalDeals } = await import("../drizzle/schema");
      const { eq } = await import("drizzle-orm");
      const updates: any = {};
      if (input.productNames !== undefined) updates.productNames = input.productNames;
      if (input.dealDescription !== undefined) updates.dealDescription = input.dealDescription;
      if (input.discountAmount !== undefined) updates.discountAmount = input.discountAmount ? String(input.discountAmount) : null;
      if (input.discountPercentage !== undefined) updates.discountPercentage = input.discountPercentage ? String(input.discountPercentage) : null;
      if (input.startDate !== undefined) updates.startDate = input.startDate;
      if (input.endDate !== undefined) updates.endDate = input.endDate;
      if (input.isActive !== undefined) updates.isActive = input.isActive;
      await db.update(vendorPromotionalDeals).set(updates).where(eq(vendorPromotionalDeals.id, input.id));
      return { success: true };
    }),

  deletePromotionalDeal: managerProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const { vendorPromotionalDeals } = await import("../drizzle/schema");
      const { eq } = await import("drizzle-orm");
      await db.delete(vendorPromotionalDeals).where(eq(vendorPromotionalDeals.id, input.id));
      return { success: true };
    }),

  listMinimumRequirements: protectedProcedure
    .input(z.object({ vendorId: z.number().optional() }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) return [];
      const { vendorMinimumRequirements } = await import("../drizzle/schema");
      const { eq } = await import("drizzle-orm");
      if (input.vendorId) {
        return db.select().from(vendorMinimumRequirements).where(eq(vendorMinimumRequirements.vendorId, input.vendorId));
      }
      return db.select().from(vendorMinimumRequirements);
    }),

  upsertMinimumRequirement: managerProcedure
    .input(z.object({
      id: z.number().optional(),
      vendorId: z.number(),
      minimumType: z.enum(["dollar", "cases", "both"]),
      minimumValue: z.number().min(0),
      appliesToDeliveryDays: z.string().optional(),
      appliesToCategories: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const { vendorMinimumRequirements } = await import("../drizzle/schema");
      const { eq } = await import("drizzle-orm");
      if (input.id) {
        await db.update(vendorMinimumRequirements).set({
          minimumType: input.minimumType,
          minimumValue: String(input.minimumValue),
          appliesToDeliveryDays: input.appliesToDeliveryDays || null,
          appliesToCategories: input.appliesToCategories || null,
        }).where(eq(vendorMinimumRequirements.id, input.id));
        return { id: input.id };
      }
      const [result] = await db.insert(vendorMinimumRequirements).values({
        vendorId: input.vendorId,
        minimumType: input.minimumType,
        minimumValue: String(input.minimumValue),
        appliesToDeliveryDays: input.appliesToDeliveryDays || null,
        appliesToCategories: input.appliesToCategories || null,
      });
      return { id: result.insertId };
    }),

  deleteMinimumRequirement: managerProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const { vendorMinimumRequirements } = await import("../drizzle/schema");
      const { eq } = await import("drizzle-orm");
      await db.delete(vendorMinimumRequirements).where(eq(vendorMinimumRequirements.id, input.id));
      return { success: true };
    }),

  // ─── COGS Tracking ────────────────────────────────────────────────────────
  recordCOGSEntry: managerProcedure
    .input(z.object({
      restaurantSlug: z.string(),
      weekStartDate: z.string(),
      totalCost: z.number().min(0),
      theoreticalUsage: z.string().optional(),
      actualUsage: z.string().optional(),
      variancePercentage: z.number().optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const { cogsEntries } = await import("../drizzle/schema");
      const [result] = await db.insert(cogsEntries).values({
        restaurantSlug: input.restaurantSlug,
        weekStartDate: input.weekStartDate,
        totalCost: String(input.totalCost),
        theoreticalUsage: input.theoreticalUsage || null,
        actualUsage: input.actualUsage || null,
        variancePercentage: input.variancePercentage ? String(input.variancePercentage) : null,
        notes: input.notes || null,
      });
      return { id: result.insertId };
    }),

  listCOGSEntries: protectedProcedure
    .input(z.object({ restaurantSlug: z.string(), limit: z.number().default(20) }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) return [];
      const { cogsEntries } = await import("../drizzle/schema");
      const { eq, desc } = await import("drizzle-orm");
      return db.select().from(cogsEntries)
        .where(eq(cogsEntries.restaurantSlug, input.restaurantSlug))
        .orderBy(desc(cogsEntries.weekStartDate))
        .limit(input.limit);
    }),

  getVarianceReport: protectedProcedure
    .input(z.object({ restaurantSlug: z.string() }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) return { entries: [], averageVariance: 0, alerts: [] };
      const { cogsEntries } = await import("../drizzle/schema");
      const { eq, desc } = await import("drizzle-orm");
      const entries = await db.select().from(cogsEntries)
        .where(eq(cogsEntries.restaurantSlug, input.restaurantSlug))
        .orderBy(desc(cogsEntries.weekStartDate))
        .limit(12);
      const variances = entries.map(e => Number(e.variancePercentage || 0));
      const avgVariance = variances.length > 0
        ? variances.reduce((a, b) => a + b, 0) / variances.length
        : 0;
      const alerts = entries.filter(e => Math.abs(Number(e.variancePercentage || 0)) > 10)
        .map(e => ({
          week: e.weekStartDate,
          variance: Number(e.variancePercentage),
          message: `${Math.abs(Number(e.variancePercentage))}% variance in week of ${e.weekStartDate} — investigate potential waste or theft`,
        }));
      return { entries, averageVariance: Math.round(avgVariance * 100) / 100, alerts };
    }),

  // ─── Sales Data ────────────────────────────────────────────────────────────
  recordSalesEntry: managerProcedure
    .input(z.object({
      restaurantSlug: z.string(),
      date: z.string(),
      inventoryItemId: z.number().optional(),
      itemName: z.string().optional(),
      quantitySold: z.number().min(0),
      source: z.enum(["manual", "toast"]),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const { salesDataEntries } = await import("../drizzle/schema");
      const [result] = await db.insert(salesDataEntries).values({
        restaurantSlug: input.restaurantSlug,
        entryDate: input.date,
        inventoryItemId: input.inventoryItemId || null,
        itemName: input.itemName || null,
        quantitySold: String(input.quantitySold),
        source: input.source,
      });
      return { id: result.insertId };
    }),

  listSalesEntries: protectedProcedure
    .input(z.object({ restaurantSlug: z.string(), limit: z.number().default(50) }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) return [];
      const { salesDataEntries } = await import("../drizzle/schema");
      const { eq, desc } = await import("drizzle-orm");
      return db.select().from(salesDataEntries)
        .where(eq(salesDataEntries.restaurantSlug, input.restaurantSlug))
        .orderBy(desc(salesDataEntries.entryDate))
        .limit(input.limit);
    }),

  // ─── Vendor Spend Dashboard ────────────────────────────────────────────────
  getVendorSpendSummary: protectedProcedure
    .input(z.object({ restaurantSlug: z.string().optional() }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) return { vendors: [], totalSpend: 0, rebateEarnings: 0 };
      // Use order line items to calculate spend per vendor
      const { vendors } = await import("../drizzle/schema");
      const allVendors = await db.select().from(vendors);
      const vendorSpend = allVendors.map(v => ({
        id: v.id,
        name: v.name,
        code: v.code,
        totalSpend: 0, // Will be calculated from order data
        orderCount: 0,
        lastOrderDate: null as string | null,
      }));
      return {
        vendors: vendorSpend,
        totalSpend: vendorSpend.reduce((a, b) => a + b.totalSpend, 0),
        rebateEarnings: 0,
      };
    }),

  // ─── Inventory Summary/Dashboard ───────────────────────────────────────────
  getSummary: protectedProcedure
    .input(z.object({ restaurantSlug: z.string() }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) return { totalItems: 0, belowReorder: 0, belowPar: 0, categories: 0, lastCountDate: null };
      const { inventoryItems } = await import("../drizzle/schema");
      const { eq } = await import("drizzle-orm");
      const items = await db.select().from(inventoryItems)
        .where(eq(inventoryItems.restaurantSlug, input.restaurantSlug));
      const belowReorder = items.filter(i => Number(i.currentStock) <= Number(i.reorderPoint));
      const belowPar = items.filter(i => Number(i.currentStock) < Number(i.parLevel));
      const categories = new Set(items.map(i => i.category));
      const lastCount = items.reduce((latest: Date | null, i) => {
        if (!i.lastCountDate) return latest;
        return !latest || i.lastCountDate > latest ? i.lastCountDate : latest;
      }, null);
      return {
        totalItems: items.length,
        belowReorder: belowReorder.length,
        belowPar: belowPar.length,
        categories: categories.size,
        lastCountDate: lastCount?.toISOString() ?? null,
      };
    }),

  // ─── Upload History ─────────────────────────────────────────────────────
  getUploadHistory: protectedProcedure
    .input(z.object({
      restaurantSlug: z.string(),
      limit: z.number().min(1).max(100).default(20),
    }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) return [];
      const { inventoryUploads } = await import("../drizzle/schema");
      const { eq, desc } = await import("drizzle-orm");
      return db.select().from(inventoryUploads)
        .where(eq(inventoryUploads.restaurantSlug, input.restaurantSlug))
        .orderBy(desc(inventoryUploads.createdAt))
        .limit(input.limit);
    }),
});
