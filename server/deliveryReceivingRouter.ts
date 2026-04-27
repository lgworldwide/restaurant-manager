import { z } from "zod";
import { protectedProcedure, managerProcedure, router } from "./_core/trpc";
import { getDb } from "./db";
import { TRPCError } from "@trpc/server";

export const deliveryReceivingRouter = router({
  list: protectedProcedure
    .input(z.object({
      restaurantSlug: z.string(),
      limit: z.number().min(1).max(200).default(50),
    }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) return [];
      const { deliveryReceivings } = await import("../drizzle/schema");
      const { eq, desc } = await import("drizzle-orm");
      return db.select().from(deliveryReceivings)
        .where(eq(deliveryReceivings.restaurantSlug, input.restaurantSlug))
        .orderBy(desc(deliveryReceivings.deliveryDate))
        .limit(input.limit);
    }),

  getById: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) return null;
      const { deliveryReceivings, deliveryReceivingItems } = await import("../drizzle/schema");
      const { eq } = await import("drizzle-orm");
      const [delivery] = await db.select().from(deliveryReceivings).where(eq(deliveryReceivings.id, input.id));
      if (!delivery) return null;
      const items = await db.select().from(deliveryReceivingItems)
        .where(eq(deliveryReceivingItems.deliveryReceivingId, input.id));
      return { ...delivery, items };
    }),

  create: protectedProcedure
    .input(z.object({
      restaurantSlug: z.string(),
      vendorName: z.string().min(1),
      deliveryDate: z.string(), // ISO date string
      status: z.enum(["complete", "partial", "issue"]),
      notes: z.string().optional(),
      photoUrls: z.array(z.string()).optional(),
      items: z.array(z.object({
        itemName: z.string().min(1),
        orderedQuantity: z.number().optional(),
        receivedQuantity: z.number().optional(),
        isDamaged: z.boolean().default(false),
        storageLocation: z.string().optional(),
        notes: z.string().optional(),
      })).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const { deliveryReceivings, deliveryReceivingItems } = await import("../drizzle/schema");

      const [result] = await db.insert(deliveryReceivings).values({
        restaurantSlug: input.restaurantSlug,
        vendorName: input.vendorName,
        deliveryDate: new Date(input.deliveryDate),
        receivedByUserId: ctx.user?.id ?? null,
        receivedByName: ctx.user?.name ?? "Unknown",
        status: input.status,
        notes: input.notes || null,
        photoUrls: input.photoUrls || null,
      });

      const deliveryId = result.insertId;

      if (input.items && input.items.length > 0) {
        for (const item of input.items) {
          await db.insert(deliveryReceivingItems).values({
            deliveryReceivingId: deliveryId,
            itemName: item.itemName,
            orderedQuantity: item.orderedQuantity !== undefined ? String(item.orderedQuantity) : null,
            receivedQuantity: item.receivedQuantity !== undefined ? String(item.receivedQuantity) : null,
            isDamaged: item.isDamaged,
            storageLocation: item.storageLocation || null,
            notes: item.notes || null,
          });
        }
      }

      return { id: deliveryId };
    }),

  update: protectedProcedure
    .input(z.object({
      id: z.number(),
      status: z.enum(["complete", "partial", "issue"]).optional(),
      notes: z.string().optional(),
      photoUrls: z.array(z.string()).optional(),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const { deliveryReceivings } = await import("../drizzle/schema");
      const { eq } = await import("drizzle-orm");
      const updates: any = {};
      if (input.status !== undefined) updates.status = input.status;
      if (input.notes !== undefined) updates.notes = input.notes || null;
      if (input.photoUrls !== undefined) updates.photoUrls = input.photoUrls;
      await db.update(deliveryReceivings).set(updates).where(eq(deliveryReceivings.id, input.id));
      return { success: true };
    }),

  delete: managerProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const { deliveryReceivings, deliveryReceivingItems } = await import("../drizzle/schema");
      const { eq } = await import("drizzle-orm");
      await db.delete(deliveryReceivingItems).where(eq(deliveryReceivingItems.deliveryReceivingId, input.id));
      await db.delete(deliveryReceivings).where(eq(deliveryReceivings.id, input.id));
      return { success: true };
    }),

  // Summary for dashboard
  getRecentSummary: protectedProcedure
    .input(z.object({ restaurantSlug: z.string() }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) return { total: 0, complete: 0, partial: 0, issues: 0, recent: [] };
      const { deliveryReceivings } = await import("../drizzle/schema");
      const { eq, desc } = await import("drizzle-orm");
      const rows = await db.select().from(deliveryReceivings)
        .where(eq(deliveryReceivings.restaurantSlug, input.restaurantSlug))
        .orderBy(desc(deliveryReceivings.deliveryDate))
        .limit(20);
      return {
        total: rows.length,
        complete: rows.filter(r => r.status === "complete").length,
        partial: rows.filter(r => r.status === "partial").length,
        issues: rows.filter(r => r.status === "issue").length,
        recent: rows.slice(0, 5),
      };
    }),
});
