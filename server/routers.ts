import { z } from "zod";
import { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, protectedProcedure, adminProcedure, managerProcedure, router } from "./_core/trpc";
import { loginWithPassword, createAccount, listAccounts, updateAccountPassword, setAccountActive } from "./customAuth";
import { TRPCError } from "@trpc/server";
import { invokeLLM } from "./_core/llm";
import { storagePut } from "./storage";
import {
  getAllRestaurants,
  getRestaurantBySlug,
  getAllVendors,
  updateVendorMinimum,
  getItemsByRestaurant,
  getItemVendorPreferences,
  upsertPriceEntry,
  getPricesForWeek,
  getPriceHistory,
  getLatestPricesForRestaurant,
  createOrderSession,
  getOrderSessions,
  getOrderSession,
  updateOrderSessionStatus,
  upsertOrderItem,
  getOrderItems,
  deleteOrderItem,
  saveOrderLineItems,
  getOrderLineItems,
  overrideLineItemVendor,
  approveAllLineItems,
  getDeliverySchedules,
  getWeekStart,
} from "./db";
import { runSeed } from "./seed";
import { getDb } from "./db";
import { runOptimization } from "./optimization";
import { inventoryRouter } from "./inventoryRouter";
import { vendorContactsRouter } from "./vendorContactsRouter";
import { deliveryReceivingRouter } from "./deliveryReceivingRouter";
import { checklistsRouter } from "./checklistsRouter";
import { weddingsRouter } from "./weddingsRouter";
import { taskRequestsRouter } from "./taskRequestsRouter";
import { employeeTicketsRouter } from "./employeeTicketsRouter";
import { timecardRouter } from "./timecardRouter";
import { alcoholSafetyRouter } from "./alcoholSafetyRouter";
import { aliasRouter } from "./aliasRouter";

export const appRouter = router({
  system: systemRouter,
  vendorContacts: vendorContactsRouter,
  deliveryReceiving: deliveryReceivingRouter,
  checklists: checklistsRouter,
  weddings: weddingsRouter,
  taskRequests: taskRequestsRouter,
  employeeTickets: employeeTicketsRouter,
  timecard: timecardRouter,
  alcoholSafety: alcoholSafetyRouter,

  auth: router({
    me: publicProcedure.query((opts) => {
      const user = opts.ctx.user;
      if (!user) return null;
      return {
        id: user.id,
        openId: user.openId,
        name: user.name,
        email: user.email,
        role: user.role,
        restaurantSlug: (user as any).restaurantSlug ?? null,
        employeeId: (user as any).employeeId ?? null,
      };
    }),
    login: publicProcedure
      .input(z.object({ username: z.string().min(1), password: z.string().min(1) }))
      .mutation(async ({ input, ctx }) => {
        try {
          const { account, user, sessionToken } = await loginWithPassword(input.username, input.password);
          const cookieOptions = getSessionCookieOptions(ctx.req);
          ctx.res.cookie(COOKIE_NAME, sessionToken, { ...cookieOptions, maxAge: ONE_YEAR_MS });
          return {
            success: true,
            user: {
              id: user.id,
              name: user.name,
              role: user.role,
              restaurantSlug: (user as any).restaurantSlug ?? null,
              employeeId: (user as any).employeeId ?? null,
            },
          };
        } catch (e: any) {
          throw new TRPCError({ code: "UNAUTHORIZED", message: e.message || "Login failed" });
        }
      }),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
    // Account management (owner only)
    listAccounts: protectedProcedure.query(async ({ ctx }) => {
      if (ctx.user.role !== "owner" && ctx.user.role !== "admin") {
        throw new TRPCError({ code: "FORBIDDEN", message: "Owner access required" });
      }
      return listAccounts();
    }),
    createAccount: protectedProcedure
      .input(z.object({
        username: z.string().min(1),
        password: z.string().min(4),
        role: z.enum(["owner", "manager", "employee"]),
        displayName: z.string().min(1),
        restaurantSlug: z.string().nullable().optional(),
        employeeId: z.number().nullable().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        if (ctx.user.role !== "owner" && ctx.user.role !== "admin") {
          throw new TRPCError({ code: "FORBIDDEN", message: "Owner access required" });
        }
        return createAccount(input);
      }),
    updatePassword: protectedProcedure
      .input(z.object({ username: z.string(), newPassword: z.string().min(4) }))
      .mutation(async ({ input, ctx }) => {
        if (ctx.user.role !== "owner" && ctx.user.role !== "admin") {
          throw new TRPCError({ code: "FORBIDDEN", message: "Owner access required" });
        }
        await updateAccountPassword(input.username, input.newPassword);
        return { success: true };
      }),
    toggleAccount: protectedProcedure
      .input(z.object({ username: z.string(), isActive: z.boolean() }))
      .mutation(async ({ input, ctx }) => {
        if (ctx.user.role !== "owner" && ctx.user.role !== "admin") {
          throw new TRPCError({ code: "FORBIDDEN", message: "Owner access required" });
        }
        await setAccountActive(input.username, input.isActive);
        return { success: true };
      }),
  }),

  // ─── Seed ──────────────────────────────────────────────────────────────────
  seed: router({
    run: publicProcedure.mutation(async () => {
      const db = await getDb();
      if (!db) throw new Error("Database not available");
      await runSeed(db);
      return { success: true };
    }),
  }),

  // ─── Restaurants ───────────────────────────────────────────────────────────
  restaurants: router({
    list: publicProcedure.query(async () => {
      return getAllRestaurants();
    }),
  }),

  // ─── Vendors ───────────────────────────────────────────────────────────────
  vendors: router({
    list: publicProcedure.query(async () => {
      return getAllVendors();
    }),
    updateMinimum: protectedProcedure
      .input(z.object({ vendorId: z.number(), minOrderAmount: z.string() }))
      .mutation(async ({ input }) => {
        await updateVendorMinimum(input.vendorId, input.minOrderAmount);
        return { success: true };
      }),
  }),

  // ─── Items ─────────────────────────────────────────────────────────────────
  items: router({
    listByRestaurant: publicProcedure
      .input(z.object({ restaurantSlug: z.string() }))
      .query(async ({ input }) => {
        const restaurant = await getRestaurantBySlug(input.restaurantSlug);
        if (!restaurant) return [];
        const itemList = await getItemsByRestaurant(restaurant.id);
        const itemIds = itemList.map((i) => i.id);
        const prefs = await getItemVendorPreferences(itemIds);
        return itemList.map((item) => ({
          ...item,
          vendorPreferences: prefs.filter((p) => p.itemId === item.id),
        }));
      }),
  }),

  // ─── Delivery Schedules ────────────────────────────────────────────────────
  deliverySchedules: router({
    byRestaurant: publicProcedure
      .input(z.object({ restaurantSlug: z.string() }))
      .query(async ({ input }) => {
        const restaurant = await getRestaurantBySlug(input.restaurantSlug);
        if (!restaurant) return [];
        const schedules = await getDeliverySchedules(restaurant.id);
        const allVendors = await getAllVendors();
        const vendorMap = new Map(allVendors.map((v) => [v.id, v]));
        return schedules.map((s) => ({
          ...s,
          vendor: vendorMap.get(s.vendorId),
        }));
      }),
    today: publicProcedure
      .input(z.object({ restaurantSlug: z.string() }))
      .query(async ({ input }) => {
        const restaurant = await getRestaurantBySlug(input.restaurantSlug);
        if (!restaurant) return [];
        const schedules = await getDeliverySchedules(restaurant.id);
        const allVendors = await getAllVendors();
        const vendorMap = new Map(allVendors.map((v) => [v.id, v]));
        const days = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
        const todayDay = days[new Date().getDay()];
        return schedules
          .filter((s) => s.orderDay === todayDay)
          .map((s) => ({ ...s, vendor: vendorMap.get(s.vendorId) }));
      }),
  }),

  // ─── Prices ────────────────────────────────────────────────────────────────
  prices: router({
    enterManual: protectedProcedure
      .input(z.object({
        restaurantSlug: z.string(),
        vendorId: z.number(),
        weekOf: z.string(), // ISO date string
        prices: z.array(z.object({
          itemId: z.number(),
          price: z.string(),
          unit: z.string().optional(),
        })),
      }))
      .mutation(async ({ input }) => {
        const restaurant = await getRestaurantBySlug(input.restaurantSlug);
        if (!restaurant) throw new Error("Restaurant not found");
        const weekOf = new Date(input.weekOf);
        let count = 0;
        for (const p of input.prices) {
          if (!p.price || parseFloat(p.price) <= 0) continue;
          await upsertPriceEntry({
            itemId: p.itemId,
            vendorId: input.vendorId,
            restaurantId: restaurant.id,
            price: p.price,
            unit: p.unit,
            weekOf,
            entryMethod: "manual",
          });
          count++;
        }
        return { success: true, count };
      }),

    enterBulk: protectedProcedure
      .input(z.object({
        restaurantSlug: z.string(),
        vendorId: z.number(),
        weekOf: z.string(),
        // Tab-separated or CSV data: itemName\tprice or itemId\tprice
        rawData: z.string(),
      }))
      .mutation(async ({ input }) => {
        const restaurant = await getRestaurantBySlug(input.restaurantSlug);
        if (!restaurant) throw new Error("Restaurant not found");
        const weekOf = new Date(input.weekOf);
        const allItems = await getItemsByRestaurant(restaurant.id);
        const itemByName = new Map(allItems.map((i) => [i.name.toLowerCase().trim(), i]));

        const lines = input.rawData.split("\n").filter((l) => l.trim());
        let count = 0;
        const errors: string[] = [];

        for (const line of lines) {
          const parts = line.split(/\t|,/).map((p) => p.trim());
          if (parts.length < 2) continue;
          const nameOrId = parts[0]!;
          const priceStr = parts[1]!.replace(/[$,\s]/g, "");
          const price = parseFloat(priceStr);
          if (isNaN(price) || price <= 0) continue;

          // Try to match by ID first, then by name
          let item = allItems.find((i) => i.id === parseInt(nameOrId));
          if (!item) item = itemByName.get(nameOrId.toLowerCase());

          if (!item) {
            errors.push(`Item not found: "${nameOrId}"`);
            continue;
          }

          await upsertPriceEntry({
            itemId: item.id,
            vendorId: input.vendorId,
            restaurantId: restaurant.id,
            price: price.toFixed(4),
            weekOf,
            entryMethod: "bulk_paste",
          });
          count++;
        }

        return { success: true, count, errors };
      }),

    extractFromImage: protectedProcedure
      .input(z.object({
        restaurantSlug: z.string(),
        vendorId: z.number(),
        weekOf: z.string(),
        imageUrl: z.string(), // storage URL
      }))
      .mutation(async ({ input }) => {
        const restaurant = await getRestaurantBySlug(input.restaurantSlug);
        if (!restaurant) throw new Error("Restaurant not found");
        const allItems = await getItemsByRestaurant(restaurant.id);
        const itemNames = allItems.map((i) => i.name);

        // Use LLM vision to extract prices from image
        const prompt = `You are analyzing a vendor price list image for a restaurant.
Extract all item names and their prices from this image.
Match each extracted item to the closest item in this master list: ${itemNames.slice(0, 100).join(", ")}...
Return a JSON array of objects with fields: "itemName" (matched name from master list), "extractedName" (as seen in image), "price" (number, no currency symbol), "unit" (e.g. "case", "lb", "each" if visible).
Only include items where you can clearly read a price. Return ONLY the JSON array, no other text.`;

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
        let extracted: Array<{ itemName: string; extractedName: string; price: number; unit?: string }> = [];
        try {
          const cleaned = content.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
          extracted = JSON.parse(cleaned);
        } catch {
          return { success: false, count: 0, errors: ["Failed to parse LLM response"], extracted: [] };
        }

        const itemByName = new Map(allItems.map((i) => [i.name.toLowerCase().trim(), i]));
        const weekOf = new Date(input.weekOf);
        let count = 0;
        const errors: string[] = [];
        const savedItems: Array<{ itemName: string; price: number; unit?: string }> = [];

        for (const entry of extracted) {
          if (!entry.itemName || !entry.price || entry.price <= 0) continue;
          const item = itemByName.get(entry.itemName.toLowerCase().trim());
          if (!item) {
            errors.push(`No match for: "${entry.extractedName}"`);
            continue;
          }
          await upsertPriceEntry({
            itemId: item.id,
            vendorId: input.vendorId,
            restaurantId: restaurant.id,
            price: entry.price.toFixed(4),
            unit: entry.unit,
            weekOf,
            entryMethod: "image_upload",
          });
          savedItems.push({ itemName: item.name, price: entry.price, unit: entry.unit });
          count++;
        }

        return { success: true, count, errors, extracted: savedItems };
      }),

    uploadImage: protectedProcedure
      .input(z.object({
        filename: z.string(),
        contentType: z.string(),
        base64Data: z.string(),
      }))
      .mutation(async ({ input }) => {
        const buffer = Buffer.from(input.base64Data, "base64");
        const key = `price-images/${Date.now()}-${input.filename}`;
        const { url } = await storagePut(key, buffer, input.contentType);
        return { url, key };
      }),

    forWeek: publicProcedure
      .input(z.object({ restaurantSlug: z.string(), weekOf: z.string() }))
      .query(async ({ input }) => {
        const restaurant = await getRestaurantBySlug(input.restaurantSlug);
        if (!restaurant) return [];
        return getPricesForWeek(restaurant.id, new Date(input.weekOf));
      }),

    history: publicProcedure
      .input(z.object({ itemId: z.number(), vendorId: z.number(), restaurantSlug: z.string(), limit: z.number().optional() }))
      .query(async ({ input }) => {
        const restaurant = await getRestaurantBySlug(input.restaurantSlug);
        if (!restaurant) return [];
        return getPriceHistory(input.itemId, input.vendorId, restaurant.id, input.limit ?? 12);
      }),

    latestAll: publicProcedure
      .input(z.object({ restaurantSlug: z.string() }))
      .query(async ({ input }) => {
        const restaurant = await getRestaurantBySlug(input.restaurantSlug);
        if (!restaurant) return [];
        const prices = await getLatestPricesForRestaurant(restaurant.id);
        const allItems = await getItemsByRestaurant(restaurant.id);
        const itemMap = new Map(allItems.map((item) => [item.id, item]));
        return prices.map((p) => ({ ...p, item: itemMap.get(p.itemId) ?? null }));
      }),

    comparison: publicProcedure
      .input(z.object({ restaurantSlug: z.string(), weekOf: z.string() }))
      .query(async ({ input }) => {
        const restaurant = await getRestaurantBySlug(input.restaurantSlug);
        if (!restaurant) return { items: [], vendors: [], matrix: {} };
        const allItems = await getItemsByRestaurant(restaurant.id);
        const allVendors = await getAllVendors();
        const weekPrices = await getPricesForWeek(restaurant.id, new Date(input.weekOf));

        // Build matrix: itemId -> vendorId -> price
        const matrix: Record<number, Record<number, { price: number; unit?: string | null; entryId: number }>> = {};
        for (const p of weekPrices) {
          if (!matrix[p.itemId]) matrix[p.itemId] = {};
          matrix[p.itemId]![p.vendorId] = {
            price: parseFloat(String(p.price)),
            unit: p.unit,
            entryId: p.id,
          };
        }

        // Find best price per item
        const bestPrices: Record<number, { vendorId: number; price: number }> = {};
        for (const [itemIdStr, vendorPrices] of Object.entries(matrix)) {
          const itemId = parseInt(itemIdStr);
          let best: { vendorId: number; price: number } | null = null;
          for (const [vendorIdStr, data] of Object.entries(vendorPrices)) {
            const vendorId = parseInt(vendorIdStr);
            if (!best || data.price < best.price) {
              best = { vendorId, price: data.price };
            }
          }
          if (best) bestPrices[itemId] = best;
        }

        return {
          items: allItems,
          vendors: allVendors,
          matrix,
          bestPrices,
        };
      }),
  }),

  // ─── Orders ────────────────────────────────────────────────────────────────
  orders: router({
    create: protectedProcedure
      .input(z.object({ restaurantSlug: z.string(), weekOf: z.string(), notes: z.string().optional() }))
      .mutation(async ({ input }) => {
        const restaurant = await getRestaurantBySlug(input.restaurantSlug);
        if (!restaurant) throw new Error("Restaurant not found");
        const id = await createOrderSession(restaurant.id, new Date(input.weekOf), input.notes);
        return { id };
      }),

    list: publicProcedure
      .input(z.object({ restaurantSlug: z.string() }))
      .query(async ({ input }) => {
        const restaurant = await getRestaurantBySlug(input.restaurantSlug);
        if (!restaurant) return [];
        return getOrderSessions(restaurant.id);
      }),

    get: publicProcedure
      .input(z.object({ sessionId: z.number() }))
      .query(async ({ input }) => {
        return getOrderSession(input.sessionId);
      }),

    setQuantities: protectedProcedure
      .input(z.object({
        sessionId: z.number(),
        items: z.array(z.object({
          itemId: z.number(),
          quantity: z.string(),
          unit: z.string().optional(),
          notes: z.string().optional(),
        })),
      }))
      .mutation(async ({ input }) => {
        for (const item of input.items) {
          if (parseFloat(item.quantity) > 0) {
            await upsertOrderItem(input.sessionId, item.itemId, item.quantity, item.unit, item.notes);
          } else {
            await deleteOrderItem(input.sessionId, item.itemId);
          }
        }
        await updateOrderSessionStatus(input.sessionId, "quantities_entered");
        return { success: true };
      }),

    getItems: publicProcedure
      .input(z.object({ sessionId: z.number() }))
      .query(async ({ input }) => {
        return getOrderItems(input.sessionId);
      }),

    optimize: protectedProcedure
      .input(z.object({ sessionId: z.number() }))
      .mutation(async ({ input }) => {
        const session = await getOrderSession(input.sessionId);
        if (!session) throw new Error("Order session not found");

        const orderItemList = await getOrderItems(input.sessionId);
        if (orderItemList.length === 0) throw new Error("No items in order");

        const allItems = await getItemsByRestaurant(session.restaurantId);
        const itemMap = new Map(allItems.map((i) => [i.id, i]));

        const allVendors = await getAllVendors();
        const weekPrices = await getPricesForWeek(session.restaurantId, session.weekOf);

        // Build price lookup: itemId -> vendorId -> price
        const priceLookup = new Map<number, Map<number, number>>();
        for (const p of weekPrices) {
          if (!priceLookup.has(p.itemId)) priceLookup.set(p.itemId, new Map());
          priceLookup.get(p.itemId)!.set(p.vendorId, parseFloat(String(p.price)));
        }

        // Build optimization input
        const optimizationItems = orderItemList.map((oi) => {
          const item = itemMap.get(oi.itemId);
          const vendorPrices = priceLookup.get(oi.itemId) ?? new Map<number, number>();
          const priceOptions = Array.from(vendorPrices.entries()).map(([vendorId, price]) => {
            const vendor = allVendors.find((v) => v.id === vendorId);
            return {
              vendorId,
              vendorCode: vendor?.code ?? "",
              vendorName: vendor?.name ?? "",
              price,
            };
          });
          return {
            itemId: oi.itemId,
            itemName: item?.name ?? `Item ${oi.itemId}`,
            quantity: parseFloat(String(oi.quantityNeeded)),
            priceOptions,
          };
        });

        const vendorMinimums = allVendors.map((v) => ({
          vendorId: v.id,
          vendorCode: v.code,
          vendorName: v.name,
          minOrderAmount: parseFloat(String(v.minOrderAmount)),
        }));

        const result = runOptimization(optimizationItems, vendorMinimums);

        // Save line items
        const lineItemsToSave = result.lineItems.map((li) => {
          const orderItem = orderItemList.find((oi) => oi.itemId === li.itemId)!;
          return {
            orderSessionId: input.sessionId,
            orderItemId: orderItem.id,
            itemId: li.itemId,
            assignedVendorId: li.assignedVendorId,
            suggestedVendorId: li.suggestedVendorId,
            quantity: li.quantity.toFixed(2),
            unitPrice: li.unitPrice.toFixed(4),
            lineTotal: li.lineTotal.toFixed(2),
          };
        });

        if (lineItemsToSave.length > 0) {
          await saveOrderLineItems(lineItemsToSave);
        }

        await updateOrderSessionStatus(input.sessionId, "optimized", {
          totalEstimatedCost: result.totalCost.toFixed(2),
          totalSavings: result.totalSavings.toFixed(2),
        });

        return { success: true, result };
      }),

    getLineItems: publicProcedure
      .input(z.object({ sessionId: z.number() }))
      .query(async ({ input }) => {
        const lineItems = await getOrderLineItems(input.sessionId);
        const allVendors = await getAllVendors();
        const vendorMap = new Map(allVendors.map((v) => [v.id, v]));
        // Fetch item names for all line items via session restaurant
        const session = await getOrderSession(input.sessionId);
        const allItems = session ? await getItemsByRestaurant(session.restaurantId) : [];
        const itemMap = new Map(allItems.map((item) => [item.id, item]));
        return lineItems.map((li) => ({
          ...li,
          item: itemMap.get(li.itemId) ?? null,
          assignedVendor: vendorMap.get(li.assignedVendorId),
          suggestedVendor: vendorMap.get(li.suggestedVendorId),
        }));
      }),

    overrideVendor: protectedProcedure
      .input(z.object({
        lineItemId: z.number(),
        newVendorId: z.number(),
        newUnitPrice: z.string().optional(),
      }))
      .mutation(async ({ input }) => {
        await overrideLineItemVendor(input.lineItemId, input.newVendorId, input.newUnitPrice);
        return { success: true };
      }),

    approve: protectedProcedure
      .input(z.object({ sessionId: z.number() }))
      .mutation(async ({ input }) => {
        await approveAllLineItems(input.sessionId);
        await updateOrderSessionStatus(input.sessionId, "approved");
        return { success: true };
      }),

     finalize: protectedProcedure
      .input(z.object({ sessionId: z.number() }))
      .mutation(async ({ input }) => {
        await updateOrderSessionStatus(input.sessionId, "finalized");
        return { success: true };
      }),
  }),

  // ─── Bar / Alcohol ─────────────────────────────────────────────────────────
  bar: router({
    list: publicProcedure
      .input(z.object({
        restaurantSlug: z.string(),
        spiritType: z.string().optional(),
        category: z.string().optional(),
        search: z.string().optional(),
      }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) return [];
        const restaurant = await getRestaurantBySlug(input.restaurantSlug);
        if (!restaurant) return [];
        const { barItems, barInventory } = await import("../drizzle/schema");
        const { eq, asc } = await import("drizzle-orm");
        const results = await db
          .select({
            id: barItems.id,
            brand: barItems.brand,
            name: barItems.name,
            spiritType: barItems.spiritType,
            category: barItems.category,
            salePrice: barItems.salePrice,
            notes: barItems.notes,
            isActive: barItems.isActive,
            sortOrder: barItems.sortOrder,
            bottleCount: barInventory.bottleCount,
            parLevel: barInventory.parLevel,
            reorderPoint: barInventory.reorderPoint,
            lastCountedAt: barInventory.lastCountedAt,
            inventoryNotes: barInventory.notes,
            inventoryId: barInventory.id,
          })
          .from(barItems)
          .leftJoin(barInventory, eq(barInventory.barItemId, barItems.id))
          .where(eq(barItems.restaurantId, restaurant.id))
          .orderBy(asc(barItems.sortOrder));
        let filtered = results.filter((r) => r.isActive);
        if (input.spiritType) filtered = filtered.filter((r) => r.spiritType === input.spiritType);
        if (input.category) filtered = filtered.filter((r) => r.category === input.category);
        if (input.search) {
          const s = input.search.toLowerCase();
          filtered = filtered.filter(
            (r) => r.brand.toLowerCase().includes(s) || r.name.toLowerCase().includes(s)
          );
        }
        return filtered;
      }),

    updateInventory: publicProcedure
      .input(z.object({
        inventoryId: z.number(),
        bottleCount: z.string(),
        parLevel: z.string().optional(),
        reorderPoint: z.string().optional(),
        notes: z.string().optional(),
      }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const { barInventory } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        await db.update(barInventory)
          .set({
            bottleCount: input.bottleCount,
            ...(input.parLevel !== undefined ? { parLevel: input.parLevel } : {}),
            ...(input.reorderPoint !== undefined ? { reorderPoint: input.reorderPoint } : {}),
            ...(input.notes !== undefined ? { notes: input.notes } : {}),
            lastCountedAt: new Date(),
          })
          .where(eq(barInventory.id, input.inventoryId));
        return { success: true };
      }),

    updateSalePrice: publicProcedure
      .input(z.object({
        barItemId: z.number(),
        salePrice: z.string().nullable(),
      }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const { barItems } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        await db.update(barItems)
          .set({ salePrice: input.salePrice })
          .where(eq(barItems.id, input.barItemId));
        return { success: true };
      }),

    getStats: publicProcedure
      .input(z.object({ restaurantSlug: z.string() }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) return { total: 0, inStock: 0, lowStock: 0, outOfStock: 0, needsReorder: 0 };
        const restaurant = await getRestaurantBySlug(input.restaurantSlug);
        if (!restaurant) return { total: 0, inStock: 0, lowStock: 0, outOfStock: 0, needsReorder: 0 };
        const { barItems, barInventory } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        const items = await db
          .select({
            bottleCount: barInventory.bottleCount,
            reorderPoint: barInventory.reorderPoint,
          })
          .from(barItems)
          .leftJoin(barInventory, eq(barInventory.barItemId, barItems.id))
          .where(eq(barItems.restaurantId, restaurant.id));
        let inStock = 0, lowStock = 0, outOfStock = 0, needsReorder = 0;
        for (const item of items) {
          const count = parseFloat(item.bottleCount ?? "0");
          const reorder = parseFloat(item.reorderPoint ?? "1");
          if (count === 0) outOfStock++;
          else if (count <= reorder) { lowStock++; needsReorder++; }
          else inStock++;
        }
        return { total: items.length, inStock, lowStock, outOfStock, needsReorder };
      }),
  }),

  // ─── Bar Recipes ────────────────────────────────────────────────────────────
  barRecipes: router({
    list: publicProcedure
      .input(z.object({ restaurantSlug: z.string() }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) return [];
        const restaurant = await getRestaurantBySlug(input.restaurantSlug);
        if (!restaurant) return [];
        const { barRecipes, barRecipeIngredients, barItems } = await import("../drizzle/schema");
        const { eq, asc } = await import("drizzle-orm");
        const recipes = await db
          .select()
          .from(barRecipes)
          .where(eq(barRecipes.restaurantId, restaurant.id))
          .orderBy(asc(barRecipes.name));
        // Load ingredients for each recipe
        const result = await Promise.all(recipes.map(async (recipe) => {
          const ingredients = await db
            .select({
              id: barRecipeIngredients.id,
              recipeId: barRecipeIngredients.recipeId,
              barItemId: barRecipeIngredients.barItemId,
              ingredientName: barRecipeIngredients.ingredientName,
              quantityOz: barRecipeIngredients.quantityOz,
              unit: barRecipeIngredients.unit,
              notes: barRecipeIngredients.notes,
              sortOrder: barRecipeIngredients.sortOrder,
              barItemBrand: barItems.brand,
              barItemCategory: barItems.category,
            })
            .from(barRecipeIngredients)
            .leftJoin(barItems, eq(barRecipeIngredients.barItemId, barItems.id))
            .where(eq(barRecipeIngredients.recipeId, recipe.id))
            .orderBy(asc(barRecipeIngredients.sortOrder));
          return { ...recipe, ingredients };
        }));
        return result;
      }),

    create: publicProcedure
      .input(z.object({
        restaurantSlug: z.string(),
        name: z.string().min(1),
        category: z.string().optional(),
        description: z.string().optional(),
        glassType: z.string().optional(),
        toastMenuItemName: z.string().optional(),
        ingredients: z.array(z.object({
          barItemId: z.number().nullable().optional(),
          ingredientName: z.string().min(1),
          quantityOz: z.number(),
          unit: z.string().default("oz"),
          notes: z.string().optional(),
          sortOrder: z.number().default(0),
        })),
      }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const restaurant = await getRestaurantBySlug(input.restaurantSlug);
        if (!restaurant) throw new Error("Restaurant not found");
        const { barRecipes, barRecipeIngredients } = await import("../drizzle/schema");
        const [result] = await db.insert(barRecipes).values({
          restaurantId: restaurant.id,
          name: input.name,
          category: input.category ?? null,
          description: input.description ?? null,
          glassType: input.glassType ?? null,
          toastMenuItemName: input.toastMenuItemName ?? null,
        });
        const recipeId = result.insertId;
        if (input.ingredients.length > 0) {
          await db.insert(barRecipeIngredients).values(
            input.ingredients.map((ing, idx) => ({
              recipeId,
              barItemId: ing.barItemId ?? null,
              ingredientName: ing.ingredientName,
              quantityOz: String(ing.quantityOz),
              unit: ing.unit,
              notes: ing.notes ?? null,
              sortOrder: ing.sortOrder ?? idx,
            }))
          );
        }
        return { success: true, recipeId };
      }),

    update: publicProcedure
      .input(z.object({
        recipeId: z.number(),
        name: z.string().min(1),
        category: z.string().optional(),
        description: z.string().optional(),
        glassType: z.string().optional(),
        toastMenuItemName: z.string().optional(),
        isActive: z.boolean().optional(),
        ingredients: z.array(z.object({
          id: z.number().optional(),
          barItemId: z.number().nullable().optional(),
          ingredientName: z.string().min(1),
          quantityOz: z.number(),
          unit: z.string().default("oz"),
          notes: z.string().optional(),
          sortOrder: z.number().default(0),
        })),
      }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const { barRecipes, barRecipeIngredients } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        await db.update(barRecipes)
          .set({
            name: input.name,
            category: input.category ?? null,
            description: input.description ?? null,
            glassType: input.glassType ?? null,
            toastMenuItemName: input.toastMenuItemName ?? null,
            ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
          })
          .where(eq(barRecipes.id, input.recipeId));
        // Replace all ingredients
        await db.delete(barRecipeIngredients).where(eq(barRecipeIngredients.recipeId, input.recipeId));
        if (input.ingredients.length > 0) {
          await db.insert(barRecipeIngredients).values(
            input.ingredients.map((ing, idx) => ({
              recipeId: input.recipeId,
              barItemId: ing.barItemId ?? null,
              ingredientName: ing.ingredientName,
              quantityOz: String(ing.quantityOz),
              unit: ing.unit,
              notes: ing.notes ?? null,
              sortOrder: ing.sortOrder ?? idx,
            }))
          );
        }
        return { success: true };
      }),

    delete: publicProcedure
      .input(z.object({ recipeId: z.number() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const { barRecipes, barRecipeIngredients } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        await db.delete(barRecipeIngredients).where(eq(barRecipeIngredients.recipeId, input.recipeId));
        await db.delete(barRecipes).where(eq(barRecipes.id, input.recipeId));
        return { success: true };
      }),
  }),

  // ─── Tequila Education Profiles ─────────────────────────────────────────────
  tequilaProfiles: router({
    list: publicProcedure
      .input(z.object({
        search: z.string().optional(),
        region: z.string().optional(),
        flavorTag: z.string().optional(),
        minRating: z.number().optional(),
        productionMethod: z.string().optional(),
        sortBy: z.enum(['brand', 'rating_desc', 'rating_asc', 'abv_desc', 'abv_asc']).default('brand'),
      }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const { tequilaProfiles } = await import("../drizzle/schema");
        const { like, gte, or, and } = await import("drizzle-orm");
        const conditions: any[] = [];
        if (input.search) {
          const s = `%${input.search}%`;
          conditions.push(or(
            like(tequilaProfiles.brand, s),
            like(tequilaProfiles.variant, s),
            like(tequilaProfiles.flavorTags, s),
            like(tequilaProfiles.region, s),
            like(tequilaProfiles.distilleryName, s),
            like(tequilaProfiles.nose, s),
            like(tequilaProfiles.palate, s),
          ));
        }
        if (input.region && input.region !== 'all') {
          conditions.push(like(tequilaProfiles.region, `%${input.region}%`));
        }
        if (input.flavorTag && input.flavorTag !== 'all') {
          conditions.push(like(tequilaProfiles.flavorTags, `%${input.flavorTag}%`));
        }
        if (input.minRating) {
          conditions.push(gte(tequilaProfiles.ratingScore, input.minRating));
        }
        if (input.productionMethod && input.productionMethod !== 'all') {
          conditions.push(like(tequilaProfiles.productionMethod, `%${input.productionMethod}%`));
        }
        const where = conditions.length > 0 ? and(...conditions) : undefined;
        const rows = await db.select().from(tequilaProfiles).where(where);
        // Sort in JS for flexibility
        rows.sort((a, b) => {
          switch (input.sortBy) {
            case 'rating_desc': return (b.ratingScore ?? 0) - (a.ratingScore ?? 0);
            case 'rating_asc': return (a.ratingScore ?? 0) - (b.ratingScore ?? 0);
            case 'abv_desc': return parseFloat(b.abv ?? '0') - parseFloat(a.abv ?? '0');
            case 'abv_asc': return parseFloat(a.abv ?? '0') - parseFloat(b.abv ?? '0');
            default: return a.brand.localeCompare(b.brand) || a.variant.localeCompare(b.variant);
          }
        });
        return rows;
      }),
  }),

  // ─── Catering ─────────────────────────────────────────────────────────────
  catering: router({
    // ── Inventory ────────────────────────────────────────────────────────────
    listInventory: publicProcedure
      .input(z.object({ restaurantSlug: z.string().default("sangrias") }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const { cateringInventory } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        return db.select().from(cateringInventory)
          .where(eq(cateringInventory.restaurantSlug, input.restaurantSlug))
          .orderBy(cateringInventory.sortOrder, cateringInventory.category, cateringInventory.name);
      }),

    updateInventoryQty: protectedProcedure
      .input(z.object({
        id: z.number(),
        currentQty: z.string(),
        parLevel: z.string().optional(),
        reorderPoint: z.string().optional(),
        notes: z.string().optional(),
      }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const { cateringInventory } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        await db.update(cateringInventory)
          .set({
            currentQty: input.currentQty,
            ...(input.parLevel !== undefined && { parLevel: input.parLevel }),
            ...(input.reorderPoint !== undefined && { reorderPoint: input.reorderPoint }),
            ...(input.notes !== undefined && { notes: input.notes }),
          })
          .where(eq(cateringInventory.id, input.id));
        return { success: true };
      }),

    // ── Events (packing list source) ─────────────────────────────────────────
    listEvents: publicProcedure
      .input(z.object({
        restaurantSlug: z.string().default("sangrias"),
        status: z.string().optional(), // pending | kitchen_confirmed | driver_confirmed | delivered
      }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const { cateringEvents } = await import("../drizzle/schema");
        const { eq, and } = await import("drizzle-orm");
        const conditions: any[] = [eq(cateringEvents.restaurantSlug, input.restaurantSlug)];
        if (input.status) conditions.push(eq(cateringEvents.packingStatus, input.status));
        return db.select().from(cateringEvents)
          .where(and(...conditions))
          .orderBy(cateringEvents.eventDate, cateringEvents.eventTime);
      }),

    getEvent: publicProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const { cateringEvents, cateringPackingItems } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        const [event] = await db.select().from(cateringEvents).where(eq(cateringEvents.id, input.id));
        if (!event) throw new Error("Event not found");
        const packingItems = await db.select().from(cateringPackingItems)
          .where(eq(cateringPackingItems.eventId, input.id))
          .orderBy(cateringPackingItems.sortOrder, cateringPackingItems.itemName);
        return { event, packingItems };
      }),

    createEvent: protectedProcedure
      .input(z.object({
        eventName: z.string(),
        clientName: z.string(),
        clientPhone: z.string().optional(),
        clientEmail: z.string().optional(),
        eventDate: z.string(),
        eventTime: z.string().optional(),
        guestCount: z.number().optional(),
        deliveryType: z.enum(["pickup", "delivery"]).default("pickup"),
        deliveryAddress: z.string().optional(),
        deliveryNotes: z.string().optional(),
        menuSummary: z.string().optional(),
        restaurantSlug: z.string().default("sangrias"),
      }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const { cateringEvents } = await import("../drizzle/schema");
        const [result] = await db.insert(cateringEvents).values({
          ...input,
          packingStatus: "pending",
        });
        return { id: (result as any).insertId };
      }),

    updateEvent: protectedProcedure
      .input(z.object({
        id: z.number(),
        eventName: z.string().optional(),
        clientName: z.string().optional(),
        clientPhone: z.string().optional(),
        clientEmail: z.string().optional(),
        eventDate: z.string().optional(),
        eventTime: z.string().optional(),
        guestCount: z.number().optional(),
        deliveryType: z.enum(["pickup", "delivery"]).optional(),
        deliveryAddress: z.string().optional(),
        deliveryNotes: z.string().optional(),
        menuSummary: z.string().optional(),
      }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const { cateringEvents } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        const { id, ...rest } = input;
        await db.update(cateringEvents).set(rest).where(eq(cateringEvents.id, id));
        return { success: true };
      }),

    deleteEvent: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const { cateringEvents, cateringPackingItems } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        await db.delete(cateringPackingItems).where(eq(cateringPackingItems.eventId, input.id));
        await db.delete(cateringEvents).where(eq(cateringEvents.id, input.id));
        return { success: true };
      }),

    // ── Packing Items ─────────────────────────────────────────────────────────
    addPackingItem: protectedProcedure
      .input(z.object({
        eventId: z.number(),
        itemName: z.string(),
        quantity: z.string().default("1"),
        unit: z.string().default("each"),
        notes: z.string().optional(),
        inventoryItemId: z.number().optional(),
      }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const { cateringPackingItems } = await import("../drizzle/schema");
        const [result] = await db.insert(cateringPackingItems).values(input);
        return { id: (result as any).insertId };
      }),

    updatePackingItem: protectedProcedure
      .input(z.object({
        id: z.number(),
        itemName: z.string().optional(),
        quantity: z.string().optional(),
        unit: z.string().optional(),
        notes: z.string().optional(),
        kitchenChecked: z.boolean().optional(),
        driverChecked: z.boolean().optional(),
      }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const { cateringPackingItems } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        const { id, ...rest } = input;
        await db.update(cateringPackingItems).set(rest).where(eq(cateringPackingItems.id, id));
        return { success: true };
      }),

    deletePackingItem: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const { cateringPackingItems } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        await db.delete(cateringPackingItems).where(eq(cateringPackingItems.id, input.id));
        return { success: true };
      }),

    // ── Packing Workflow (two-step approval) ──────────────────────────────────
    kitchenConfirm: protectedProcedure
      .input(z.object({ eventId: z.number(), confirmedBy: z.string() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const { cateringEvents } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        await db.update(cateringEvents).set({
          packingStatus: "kitchen_confirmed",
          kitchenConfirmedAt: new Date(),
          kitchenConfirmedBy: input.confirmedBy,
        }).where(eq(cateringEvents.id, input.eventId));
        return { success: true };
      }),

    driverConfirm: protectedProcedure
      .input(z.object({ eventId: z.number(), confirmedBy: z.string() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const { cateringEvents } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        await db.update(cateringEvents).set({
          packingStatus: "driver_confirmed",
          driverConfirmedAt: new Date(),
          driverConfirmedBy: input.confirmedBy,
        }).where(eq(cateringEvents.id, input.eventId));
        return { success: true };
      }),

    markDelivered: protectedProcedure
      .input(z.object({ eventId: z.number(), driverName: z.string(), notes: z.string().optional() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const { cateringEvents } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        await db.update(cateringEvents).set({
          packingStatus: "delivered",
          deliveredAt: new Date(),
          assignedDriverName: input.driverName,
          driverNotes: input.notes,
        }).where(eq(cateringEvents.id, input.eventId));
        return { success: true };
      }),

    claimDelivery: protectedProcedure
      .input(z.object({ eventId: z.number(), driverName: z.string() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const { cateringEvents } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        await db.update(cateringEvents).set({
          assignedDriverName: input.driverName,
        }).where(eq(cateringEvents.id, input.eventId));
        return { success: true };
      }),

    // ── Staff Claims (multi-staff per event) ──────────────────────────────────
    listStaffClaims: publicProcedure
      .input(z.object({ eventId: z.number() }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const sql = await import("drizzle-orm");
        const { default: mysql } = await import("mysql2/promise");
        // Use raw query since catering_staff_claims is not in Drizzle schema yet
        const conn = await mysql.createConnection(process.env.DATABASE_URL!);
        const [rows] = await conn.execute("SELECT * FROM catering_staff_claims WHERE eventId = ? ORDER BY claimedAt ASC", [input.eventId]);
        await conn.end();
        return rows as any[];
      }),
    claimShift: protectedProcedure
      .input(z.object({ eventId: z.number(), role: z.string().default("driver"), notes: z.string().optional() }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const { default: mysql } = await import("mysql2/promise");
        const conn = await mysql.createConnection(process.env.DATABASE_URL!);
        // Check if already claimed
        const [existing] = await conn.execute("SELECT id FROM catering_staff_claims WHERE eventId = ? AND userId = ?", [input.eventId, ctx.user.openId]);
        if ((existing as any[]).length > 0) {
          await conn.end();
          throw new Error("You have already claimed this shift");
        }
        await conn.execute(
          "INSERT INTO catering_staff_claims (eventId, userId, userName, role, notes) VALUES (?, ?, ?, ?, ?)",
          [input.eventId, ctx.user.openId, ctx.user.name, input.role, input.notes ?? null]
        );
        await conn.end();
        return { success: true };
      }),
    unclaimShift: protectedProcedure
      .input(z.object({ eventId: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const { default: mysql } = await import("mysql2/promise");
        const conn = await mysql.createConnection(process.env.DATABASE_URL!);
        await conn.execute("DELETE FROM catering_staff_claims WHERE eventId = ? AND userId = ?", [input.eventId, ctx.user.openId]);
        await conn.end();
        return { success: true };
      }),

    // ── Vehicles ─────────────────────────────────────────────────────────────
    listVehicles: publicProcedure
      .input(z.object({ restaurantSlug: z.string().default("sangrias") }))
      .query(async ({ input }) => {
        const { default: mysql } = await import("mysql2/promise");
        const conn = await mysql.createConnection(process.env.DATABASE_URL!);
        const [rows] = await conn.execute("SELECT * FROM catering_vehicles WHERE restaurantSlug = ? AND isActive = 1 ORDER BY name", [input.restaurantSlug]);
        await conn.end();
        return rows as any[];
      }),
    assignVehicle: protectedProcedure
      .input(z.object({ eventId: z.number(), vehicleId: z.number().nullable(), vehicleNote: z.string().optional(), isPersonalCar: z.boolean().default(false) }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const { cateringEvents } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        await db.update(cateringEvents).set({
          vehicleId: input.vehicleId,
          vehicleNote: input.vehicleNote ?? null,
          isPersonalCar: input.isPersonalCar ? 1 : 0,
        } as any).where(eq(cateringEvents.id, input.eventId));
        return { success: true };
      }),

    // ── Driver Location Tracking ──────────────────────────────────────────────
    updateDriverLocation: protectedProcedure
      .input(z.object({ latitude: z.number(), longitude: z.number(), eventId: z.number().optional(), heading: z.number().optional(), speed: z.number().optional() }))
      .mutation(async ({ input, ctx }) => {
        const { default: mysql } = await import("mysql2/promise");
        const conn = await mysql.createConnection(process.env.DATABASE_URL!);
        await conn.execute(
          `INSERT INTO catering_driver_locations (userId, userName, eventId, latitude, longitude, heading, speed)
           VALUES (?, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE userName=VALUES(userName), eventId=VALUES(eventId), latitude=VALUES(latitude), longitude=VALUES(longitude), heading=VALUES(heading), speed=VALUES(speed), updatedAt=NOW()`,
          [ctx.user.openId, ctx.user.name, input.eventId ?? null, input.latitude, input.longitude, input.heading ?? null, input.speed ?? null]
        );
        await conn.end();
        return { success: true };
      }),
    listDriverLocations: publicProcedure
      .query(async () => {
        const { default: mysql } = await import("mysql2/promise");
        const conn = await mysql.createConnection(process.env.DATABASE_URL!);
        // Only return locations updated in the last 2 hours
        const [rows] = await conn.execute("SELECT * FROM catering_driver_locations WHERE updatedAt > DATE_SUB(NOW(), INTERVAL 2 HOUR)");
        await conn.end();
        return rows as any[];
      }),

    // ── Update event with new fields ──────────────────────────────────────────
    updateEventMeta: protectedProcedure
      .input(z.object({
        id: z.number(),
        eventType: z.string().optional(),
        orderTotal: z.number().optional(),
        latitude: z.number().optional(),
        longitude: z.number().optional(),
        claimingOpen: z.boolean().optional(),
      }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const { cateringEvents } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        const { id, ...rest } = input;
        await db.update(cateringEvents).set(rest as any).where(eq(cateringEvents.id, id));
        return { success: true };
      }),
  }),

  // ─── Employee Management ──────────────────────────────────────
  employees: router({
    list: protectedProcedure
      .input(z.object({ restaurantSlug: z.string() }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) return [];
        const { employees } = await import("../drizzle/schema");
        const { eq, and } = await import("drizzle-orm");
        return db.select().from(employees).where(and(eq(employees.restaurantSlug, input.restaurantSlug), eq(employees.isActive, true))).orderBy(employees.lastName);
      }),
    getById: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) return null;
        const { employees } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        const rows = await db.select().from(employees).where(eq(employees.id, input.id));
        return rows[0] || null;
      }),
    create: protectedProcedure
      .input(z.object({
        restaurantSlug: z.string(),
        firstName: z.string(),
        lastName: z.string(),
        hireDate: z.string(),
        role: z.string(),
        phone: z.string().optional(),
        emergencyContactName: z.string().optional(),
        emergencyContactPhone: z.string().optional(),
        photoUrl: z.string().optional(),
      }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const { employees } = await import("../drizzle/schema");
        const result = await db.insert(employees).values({ ...input, hireDate: new Date(input.hireDate) });
        return { id: result[0].insertId };
      }),
    update: protectedProcedure
      .input(z.object({
        id: z.number(),
        firstName: z.string().optional(),
        lastName: z.string().optional(),
        hireDate: z.string().optional(),
        role: z.string().optional(),
        phone: z.string().optional(),
        emergencyContactName: z.string().optional(),
        emergencyContactPhone: z.string().optional(),
        photoUrl: z.string().optional(),
        handbookAgreed: z.boolean().optional(),
        handbookSignedDate: z.string().optional(),
        isActive: z.boolean().optional(),
      }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const { employees } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        const { id, hireDate, handbookSignedDate, ...rest } = input;
        const updates: any = { ...rest };
        if (hireDate) updates.hireDate = new Date(hireDate);
        if (handbookSignedDate) updates.handbookSignedDate = new Date(handbookSignedDate);
        await db.update(employees).set(updates).where(eq(employees.id, id));
        return { success: true };
      }),
    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const { employees } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        await db.update(employees).set({ isActive: false }).where(eq(employees.id, input.id));
        return { success: true };
      }),

    // Credentials
    listCredentials: protectedProcedure
      .input(z.object({ employeeId: z.number() }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) return [];
        const { employeeCredentials } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        return db.select().from(employeeCredentials).where(eq(employeeCredentials.employeeId, input.employeeId));
      }),
    createCredential: protectedProcedure
      .input(z.object({
        employeeId: z.number(),
        type: z.string(),
        credentialName: z.string(),
        expirationDate: z.string().optional(),
        issuedDate: z.string().optional(),
        notes: z.string().optional(),
      }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const { employeeCredentials } = await import("../drizzle/schema");
        const vals: any = { ...input };
        if (vals.expirationDate) vals.expirationDate = new Date(vals.expirationDate);
        if (vals.issuedDate) vals.issuedDate = new Date(vals.issuedDate);
        const result = await db.insert(employeeCredentials).values(vals);
        return { id: result[0].insertId };
      }),
    deleteCredential: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const { employeeCredentials } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        await db.delete(employeeCredentials).where(eq(employeeCredentials.id, input.id));
        return { success: true };
      }),

    // Evaluation Criteria
    listCriteria: protectedProcedure
      .input(z.object({ restaurantSlug: z.string() }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) return [];
        const { evaluationCriteria } = await import("../drizzle/schema");
        const { eq, and } = await import("drizzle-orm");
        return db.select().from(evaluationCriteria).where(and(eq(evaluationCriteria.restaurantSlug, input.restaurantSlug), eq(evaluationCriteria.isActive, true))).orderBy(evaluationCriteria.sortOrder);
      }),
    createCriteria: protectedProcedure
      .input(z.object({ restaurantSlug: z.string(), category: z.string(), name: z.string(), sortOrder: z.number().optional() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const { evaluationCriteria } = await import("../drizzle/schema");
        const result = await db.insert(evaluationCriteria).values(input);
        return { id: result[0].insertId };
      }),
    updateCriteria: protectedProcedure
      .input(z.object({ id: z.number(), name: z.string().optional(), category: z.string().optional(), sortOrder: z.number().optional(), isActive: z.boolean().optional() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const { evaluationCriteria } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        const { id, ...rest } = input;
        await db.update(evaluationCriteria).set(rest).where(eq(evaluationCriteria.id, id));
        return { success: true };
      }),

    // Evaluations
    listEvaluations: protectedProcedure
      .input(z.object({ employeeId: z.number() }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) return [];
        const { evaluations } = await import("../drizzle/schema");
        const { eq, desc } = await import("drizzle-orm");
        return db.select().from(evaluations).where(eq(evaluations.employeeId, input.employeeId)).orderBy(desc(evaluations.evaluationDate));
      }),
    getEvaluation: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) return null;
        const { evaluations, evaluationScores } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        const evalRows = await db.select().from(evaluations).where(eq(evaluations.id, input.id));
        if (!evalRows[0]) return null;
        const scores = await db.select().from(evaluationScores).where(eq(evaluationScores.evaluationId, input.id));
        return { ...evalRows[0], scores };
      }),
    createEvaluation: protectedProcedure
      .input(z.object({
        employeeId: z.number(),
        evaluatorName: z.string(),
        evaluationDate: z.string(),
        notes: z.string().optional(),
        scores: z.array(z.object({ criteriaId: z.number(), passed: z.boolean() })),
      }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const { evaluations, evaluationScores } = await import("../drizzle/schema");
        const totalScore = input.scores.filter(s => s.passed).length;
        const result = await db.insert(evaluations).values({
          employeeId: input.employeeId,
          evaluatorName: input.evaluatorName,
          evaluationDate: new Date(input.evaluationDate),
          totalScore,
          notes: input.notes,
        });
        const evalId = result[0].insertId;
        if (input.scores.length > 0) {
          await db.insert(evaluationScores).values(input.scores.map(s => ({ evaluationId: evalId, criteriaId: s.criteriaId, passed: s.passed })));
        }
        return { id: evalId, totalScore };
      }),

    // Sales Metrics
    listSalesMetrics: protectedProcedure
      .input(z.object({ employeeId: z.number() }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) return [];
        const { employeeSalesMetrics } = await import("../drizzle/schema");
        const { eq, desc } = await import("drizzle-orm");
        return db.select().from(employeeSalesMetrics).where(eq(employeeSalesMetrics.employeeId, input.employeeId)).orderBy(desc(employeeSalesMetrics.shiftDate));
      }),
    addSalesMetric: protectedProcedure
      .input(z.object({
        employeeId: z.number(),
        shiftDate: z.string(),
        totalSales: z.number(),
        ticketCount: z.number(),
        guestCount: z.number(),
        source: z.string().optional(),
        notes: z.string().optional(),
      }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const { employeeSalesMetrics } = await import("../drizzle/schema");
        await db.insert(employeeSalesMetrics).values({ ...input, shiftDate: new Date(input.shiftDate), totalSales: String(input.totalSales) });
        return { success: true };
      }),
    bulkAddSalesMetrics: protectedProcedure
      .input(z.object({
        metrics: z.array(z.object({
          employeeId: z.number(),
          shiftDate: z.string(),
          totalSales: z.number(),
          ticketCount: z.number(),
          guestCount: z.number(),
          source: z.string().optional(),
        })),
      }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const { employeeSalesMetrics } = await import("../drizzle/schema");
        if (input.metrics.length > 0) {
          await db.insert(employeeSalesMetrics).values(input.metrics.map(m => ({ ...m, shiftDate: new Date(m.shiftDate), totalSales: String(m.totalSales) })));
        }
        return { count: input.metrics.length };
      }),

    // Leaderboard
    leaderboard: protectedProcedure
      .input(z.object({ restaurantSlug: z.string() }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) return [];
        const { employees, evaluations } = await import("../drizzle/schema");
        const { eq, and, desc } = await import("drizzle-orm");
        const emps = await db.select().from(employees).where(and(eq(employees.restaurantSlug, input.restaurantSlug), eq(employees.isActive, true)));
        const results = [];
        for (const emp of emps) {
          const evals = await db.select().from(evaluations).where(eq(evaluations.employeeId, emp.id)).orderBy(desc(evaluations.evaluationDate));
          results.push({ employee: emp, latestScore: evals[0]?.totalScore ?? null, evaluationCount: evals.length, latestDate: evals[0]?.evaluationDate ?? null });
        }
        return results.sort((a, b) => (b.latestScore ?? -1) - (a.latestScore ?? -1));
      }),

    // ─── Shifts ─────────────────────────────────────────────────
    listShifts: protectedProcedure
      .input(z.object({ restaurantSlug: z.string(), weekStart: z.string(), weekEnd: z.string() }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) return [];
        const { shifts, shiftAssignments, employees } = await import("../drizzle/schema");
        const { eq, and, gte, lte } = await import("drizzle-orm");
        const shiftRows = await db.select().from(shifts).where(and(eq(shifts.restaurantSlug, input.restaurantSlug), gte(shifts.shiftDate, new Date(input.weekStart)), lte(shifts.shiftDate, new Date(input.weekEnd)))).orderBy(shifts.shiftDate);
        const result = [];
        for (const s of shiftRows) {
          const assigns = await db.select().from(shiftAssignments).where(eq(shiftAssignments.shiftId, s.id));
          const assignsWithNames = [];
          for (const a of assigns) {
            const empRows = await db.select().from(employees).where(eq(employees.id, a.employeeId));
            assignsWithNames.push({ ...a, employeeName: empRows[0] ? `${empRows[0].firstName} ${empRows[0].lastName}` : "Unknown" });
          }
          result.push({ ...s, assignments: assignsWithNames });
        }
        return result;
      }),
    createShift: protectedProcedure
      .input(z.object({
        restaurantSlug: z.string(),
        shiftDate: z.string(),
        startTime: z.string(),
        endTime: z.string(),
        roleNeeded: z.string(),
        positionsNeeded: z.number().optional(),
        isOpen: z.boolean().optional(),
        notes: z.string().optional(),
      }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const { shifts } = await import("../drizzle/schema");
        const result = await db.insert(shifts).values({ ...input, shiftDate: new Date(input.shiftDate) });
        return { id: result[0].insertId };
      }),
    updateShift: protectedProcedure
      .input(z.object({
        id: z.number(),
        startTime: z.string().optional(),
        endTime: z.string().optional(),
        roleNeeded: z.string().optional(),
        positionsNeeded: z.number().optional(),
        isOpen: z.boolean().optional(),
        notes: z.string().optional(),
      }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const { shifts } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        const { id, ...rest } = input;
        await db.update(shifts).set(rest).where(eq(shifts.id, id));
        return { success: true };
      }),
    deleteShift: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const { shifts, shiftAssignments } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        await db.delete(shiftAssignments).where(eq(shiftAssignments.shiftId, input.id));
        await db.delete(shifts).where(eq(shifts.id, input.id));
        return { success: true };
      }),
    assignShift: protectedProcedure
      .input(z.object({ shiftId: z.number(), employeeId: z.number(), assignedBy: z.string().optional() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const { shiftAssignments, shifts } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        await db.insert(shiftAssignments).values({ ...input, status: "assigned" });
        const shiftRows = await db.select().from(shifts).where(eq(shifts.id, input.shiftId));
        if (shiftRows[0]) {
          const newFilled = (shiftRows[0].positionsFilled || 0) + 1;
          await db.update(shifts).set({ positionsFilled: newFilled, isOpen: newFilled < shiftRows[0].positionsNeeded }).where(eq(shifts.id, input.shiftId));
        }
        return { success: true };
      }),
    claimShift: protectedProcedure
      .input(z.object({ shiftId: z.number(), employeeId: z.number() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const { shiftAssignments, shifts } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        await db.insert(shiftAssignments).values({ ...input, status: "claimed" });
        const shiftRows = await db.select().from(shifts).where(eq(shifts.id, input.shiftId));
        if (shiftRows[0]) {
          const newFilled = (shiftRows[0].positionsFilled || 0) + 1;
          await db.update(shifts).set({ positionsFilled: newFilled, isOpen: newFilled < shiftRows[0].positionsNeeded }).where(eq(shifts.id, input.shiftId));
        }
        return { success: true };
      }),
    removeAssignment: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const { shiftAssignments, shifts } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        const assignRows = await db.select().from(shiftAssignments).where(eq(shiftAssignments.id, input.id));
        if (assignRows[0]) {
          await db.delete(shiftAssignments).where(eq(shiftAssignments.id, input.id));
          const shiftRows = await db.select().from(shifts).where(eq(shifts.id, assignRows[0].shiftId));
          if (shiftRows[0]) {
            const newFilled = Math.max(0, (shiftRows[0].positionsFilled || 0) - 1);
            await db.update(shifts).set({ positionsFilled: newFilled, isOpen: true }).where(eq(shifts.id, assignRows[0].shiftId));
          }
        }
        return { success: true };
      }),

    // Availability
    listAvailability: protectedProcedure
      .input(z.object({ employeeId: z.number() }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) return [];
        const { employeeAvailability } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        return db.select().from(employeeAvailability).where(eq(employeeAvailability.employeeId, input.employeeId)).orderBy(employeeAvailability.dayOfWeek);
      }),
    setAvailability: protectedProcedure
      .input(z.object({
        employeeId: z.number(),
        availability: z.array(z.object({ dayOfWeek: z.number(), startTime: z.string(), endTime: z.string(), isAvailable: z.boolean() })),
      }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const { employeeAvailability } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        await db.delete(employeeAvailability).where(eq(employeeAvailability.employeeId, input.employeeId));
        if (input.availability.length > 0) {
          await db.insert(employeeAvailability).values(input.availability.map(a => ({ ...a, employeeId: input.employeeId })));
        }
        return { success: true };
      }),
    allAvailability: protectedProcedure
      .input(z.object({ restaurantSlug: z.string() }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) return [];
        const { employees, employeeAvailability } = await import("../drizzle/schema");
        const { eq, and } = await import("drizzle-orm");
        const emps = await db.select().from(employees).where(and(eq(employees.restaurantSlug, input.restaurantSlug), eq(employees.isActive, true)));
        const result = [];
        for (const emp of emps) {
          const avail = await db.select().from(employeeAvailability).where(eq(employeeAvailability.employeeId, emp.id));
          result.push({ employee: emp, availability: avail });
        }
        return result;
      }),

    // Swap Requests
    requestSwap: protectedProcedure
      .input(z.object({ shiftAssignmentId: z.number(), requestedById: z.number(), targetEmployeeId: z.number().optional(), reason: z.string().optional() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const { shiftSwapRequests, shiftAssignments } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        await db.insert(shiftSwapRequests).values(input);
        await db.update(shiftAssignments).set({ status: "swap_requested" }).where(eq(shiftAssignments.id, input.shiftAssignmentId));
        return { success: true };
      }),
    listSwapRequests: protectedProcedure
      .input(z.object({ restaurantSlug: z.string() }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) return [];
        const { shiftSwapRequests, shiftAssignments, shifts, employees } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        const swaps = await db.select().from(shiftSwapRequests).where(eq(shiftSwapRequests.status, "pending"));
        const result = [];
        for (const swap of swaps) {
          const assignRows = await db.select().from(shiftAssignments).where(eq(shiftAssignments.id, swap.shiftAssignmentId));
          if (!assignRows[0]) continue;
          const shiftRows = await db.select().from(shifts).where(eq(shifts.id, assignRows[0].shiftId));
          if (!shiftRows[0] || shiftRows[0].restaurantSlug !== input.restaurantSlug) continue;
          const reqBy = await db.select().from(employees).where(eq(employees.id, swap.requestedById));
          result.push({ ...swap, shift: shiftRows[0], requestedBy: reqBy[0] });
        }
        return result;
      }),
    resolveSwap: protectedProcedure
      .input(z.object({ id: z.number(), status: z.string(), managerNotes: z.string().optional() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const { shiftSwapRequests, shiftAssignments } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        const swapRows = await db.select().from(shiftSwapRequests).where(eq(shiftSwapRequests.id, input.id));
        if (!swapRows[0]) throw new Error("Swap not found");
        await db.update(shiftSwapRequests).set({ status: input.status, managerNotes: input.managerNotes }).where(eq(shiftSwapRequests.id, input.id));
        if (input.status === "approved") {
          await db.update(shiftAssignments).set({ status: "dropped" }).where(eq(shiftAssignments.id, swapRows[0].shiftAssignmentId));
        } else {
          await db.update(shiftAssignments).set({ status: "assigned" }).where(eq(shiftAssignments.id, swapRows[0].shiftAssignmentId));
        }
        return { success: true };
      }),

    // ── Health & Safety ──────────────────────────────────────────────────────
    getHealthSafety: protectedProcedure
      .input(z.object({ employeeId: z.number() }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) return null;
        const { employeeHealthSafety } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        const rows = await db.select().from(employeeHealthSafety).where(eq(employeeHealthSafety.employeeId, input.employeeId));
        return rows[0] || null;
      }),

    upsertHealthSafety: protectedProcedure
      .input(z.object({
        employeeId: z.number(),
        allergies: z.array(z.string()).optional(),
        healthConditions: z.array(z.string()).optional(),
        doctorName: z.string().optional(),
        doctorPhone: z.string().optional(),
        insuranceProvider: z.string().optional(),
        policyNumber: z.string().optional(),
        groupNumber: z.string().optional(),
      }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const { employeeHealthSafety } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        const existing = await db.select().from(employeeHealthSafety).where(eq(employeeHealthSafety.employeeId, input.employeeId));
        const payload = {
          allergies: input.allergies ?? [],
          healthConditions: input.healthConditions ?? [],
          doctorName: input.doctorName ?? null,
          doctorPhone: input.doctorPhone ?? null,
          insuranceProvider: input.insuranceProvider ?? null,
          policyNumber: input.policyNumber ?? null,
          groupNumber: input.groupNumber ?? null,
        };
        if (existing.length > 0) {
          await db.update(employeeHealthSafety).set(payload).where(eq(employeeHealthSafety.employeeId, input.employeeId));
        } else {
          await db.insert(employeeHealthSafety).values({ employeeId: input.employeeId, ...payload });
        }
        return { success: true };
      }),
    // ── Shift Templates ──────────────────────────────────────────────
    listShiftTemplates: protectedProcedure
      .input(z.object({ restaurantSlug: z.string() }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) return [];
        const { shiftTemplates } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        return db.select().from(shiftTemplates).where(eq(shiftTemplates.restaurantSlug, input.restaurantSlug));
      }),
    createShiftTemplate: protectedProcedure
      .input(z.object({
        restaurantSlug: z.string(),
        name: z.string(),
        positions: z.array(z.object({ role: z.string(), count: z.number() })),
      }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const { shiftTemplates } = await import("../drizzle/schema");
        const [result] = await db.insert(shiftTemplates).values(input);
        return { id: result.insertId };
      }),
    deleteShiftTemplate: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const { shiftTemplates } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        await db.delete(shiftTemplates).where(eq(shiftTemplates.id, input.id));
        return { success: true };
      }),
    applyShiftTemplate: protectedProcedure
      .input(z.object({
        restaurantSlug: z.string(),
        templateId: z.number(),
        shiftDate: z.string(),
        shiftType: z.string().optional(),
        startTime: z.string(),
        endTime: z.string(),
      }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const { shiftTemplates, shifts } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        const [template] = await db.select().from(shiftTemplates).where(eq(shiftTemplates.id, input.templateId));
        if (!template) throw new Error("Template not found");
        const created = [];
        for (const pos of template.positions) {
          const [result] = await db.insert(shifts).values({
            restaurantSlug: input.restaurantSlug,
            shiftDate: new Date(input.shiftDate),
            startTime: input.startTime,
            endTime: input.endTime,
            roleNeeded: pos.role,
            positionsNeeded: pos.count,
            shiftType: input.shiftType || "mid",
          });
          created.push(result.insertId);
        }
        return { created };
      }),

    // ── Manager Checkout Verification ────────────────────────────────
    verifyCheckout: protectedProcedure
      .input(z.object({ shiftId: z.number(), verifiedBy: z.string() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const { shifts } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        await db.update(shifts).set({
          checkoutStatus: "checked_out",
          checkoutVerifiedBy: input.verifiedBy,
          checkoutVerifiedAt: new Date(),
        }).where(eq(shifts.id, input.shiftId));
        return { success: true };
      }),
    requestCheckout: protectedProcedure
      .input(z.object({ shiftId: z.number() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const { shifts } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        await db.update(shifts).set({ checkoutStatus: "pending" }).where(eq(shifts.id, input.shiftId));
        return { success: true };
      }),

    // ── CSV Schedule Upload ──────────────────────────────────────────
    importScheduleFromCSV: protectedProcedure
      .input(z.object({
        restaurantSlug: z.string(),
        rows: z.array(z.object({
          employeeName: z.string(),
          shiftDate: z.string(),
          startTime: z.string(),
          endTime: z.string(),
          role: z.string().optional(),
          shiftType: z.string().optional(),
        })),
      }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const { shifts, shiftAssignments, employees } = await import("../drizzle/schema");
        const { eq, and } = await import("drizzle-orm");
        let imported = 0;
        let skipped = 0;
        for (const row of input.rows) {
          // Find employee by name
          const allEmps = await db.select().from(employees).where(eq(employees.restaurantSlug, input.restaurantSlug));
          const emp = allEmps.find(e => `${e.firstName} ${e.lastName}`.toLowerCase() === row.employeeName.toLowerCase()
            || e.firstName.toLowerCase() === row.employeeName.toLowerCase());
          // Create shift
          const [shiftResult] = await db.insert(shifts).values({
            restaurantSlug: input.restaurantSlug,
            shiftDate: new Date(row.shiftDate),
            startTime: row.startTime,
            endTime: row.endTime,
            roleNeeded: row.role || "Server",
            positionsNeeded: 1,
            positionsFilled: emp ? 1 : 0,
            isOpen: !emp,
            shiftType: row.shiftType || "mid",
          });
          if (emp) {
            await db.insert(shiftAssignments).values({
              shiftId: shiftResult.insertId,
              employeeId: emp.id,
              status: "assigned",
            });
            imported++;
          } else {
            skipped++;
          }
        }
        return { imported, skipped, total: input.rows.length };
      }),

    // ── Employee License Upload ──────────────────────────────────────
    listLicenseFiles: protectedProcedure
      .input(z.object({ employeeId: z.number() }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) return [];
        const { employeeLicenseFiles } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        return db.select().from(employeeLicenseFiles).where(eq(employeeLicenseFiles.employeeId, input.employeeId));
      }),
    addLicenseFile: protectedProcedure
      .input(z.object({
        employeeId: z.number(),
        credentialId: z.number().optional(),
        fileUrl: z.string(),
        fileKey: z.string(),
        fileName: z.string().optional(),
        uploadedByName: z.string().optional(),
      }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const { employeeLicenseFiles } = await import("../drizzle/schema");
        const [result] = await db.insert(employeeLicenseFiles).values(input);
        return { id: result.insertId };
      }),
    removeLicenseFile: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        const { employeeLicenseFiles } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        await db.delete(employeeLicenseFiles).where(eq(employeeLicenseFiles.id, input.id));
        return { success: true };
      }),
  }),

  inventory: inventoryRouter,
  aliases: aliasRouter,
});
export type AppRouter = typeof appRouter;
