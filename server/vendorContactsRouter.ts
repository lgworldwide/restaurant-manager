import { z } from "zod";
import { protectedProcedure, managerProcedure, router } from "./_core/trpc";
import { getDb } from "./db";
import { TRPCError } from "@trpc/server";

export const vendorContactsRouter = router({
  list: protectedProcedure
    .input(z.object({ restaurantSlug: z.string().optional() }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) return [];
      const { vendorContacts } = await import("../drizzle/schema");
      const { asc } = await import("drizzle-orm");
      const rows = await db.select().from(vendorContacts).orderBy(asc(vendorContacts.vendorName));
      if (input.restaurantSlug) {
        return rows.filter(r => !r.restaurantSlug || r.restaurantSlug === input.restaurantSlug);
      }
      return rows;
    }),

  getById: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) return null;
      const { vendorContacts } = await import("../drizzle/schema");
      const { eq } = await import("drizzle-orm");
      const [row] = await db.select().from(vendorContacts).where(eq(vendorContacts.id, input.id));
      return row ?? null;
    }),

  create: managerProcedure
    .input(z.object({
      vendorName: z.string().min(1),
      repName: z.string().optional(),
      repPhone: z.string().optional(),
      repEmail: z.string().optional(),
      companyWebsite: z.string().optional(),
      accountNumber: z.string().optional(),
      deliveryDays: z.array(z.string()).optional(),
      notes: z.string().optional(),
      restaurantSlug: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const { vendorContacts } = await import("../drizzle/schema");
      const [result] = await db.insert(vendorContacts).values({
        vendorName: input.vendorName,
        repName: input.repName || null,
        repPhone: input.repPhone || null,
        repEmail: input.repEmail || null,
        companyWebsite: input.companyWebsite || null,
        accountNumber: input.accountNumber || null,
        deliveryDays: input.deliveryDays || null,
        notes: input.notes || null,
        restaurantSlug: input.restaurantSlug || null,
      });
      return { id: result.insertId };
    }),

  update: managerProcedure
    .input(z.object({
      id: z.number(),
      vendorName: z.string().optional(),
      repName: z.string().optional(),
      repPhone: z.string().optional(),
      repEmail: z.string().optional(),
      companyWebsite: z.string().optional(),
      accountNumber: z.string().optional(),
      deliveryDays: z.array(z.string()).optional(),
      notes: z.string().optional(),
      restaurantSlug: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const { vendorContacts } = await import("../drizzle/schema");
      const { eq } = await import("drizzle-orm");
      const updates: any = {};
      if (input.vendorName !== undefined) updates.vendorName = input.vendorName;
      if (input.repName !== undefined) updates.repName = input.repName || null;
      if (input.repPhone !== undefined) updates.repPhone = input.repPhone || null;
      if (input.repEmail !== undefined) updates.repEmail = input.repEmail || null;
      if (input.companyWebsite !== undefined) updates.companyWebsite = input.companyWebsite || null;
      if (input.accountNumber !== undefined) updates.accountNumber = input.accountNumber || null;
      if (input.deliveryDays !== undefined) updates.deliveryDays = input.deliveryDays || null;
      if (input.notes !== undefined) updates.notes = input.notes || null;
      if (input.restaurantSlug !== undefined) updates.restaurantSlug = input.restaurantSlug || null;
      await db.update(vendorContacts).set(updates).where(eq(vendorContacts.id, input.id));
      return { success: true };
    }),

  delete: managerProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const { vendorContacts } = await import("../drizzle/schema");
      const { eq } = await import("drizzle-orm");
      await db.delete(vendorContacts).where(eq(vendorContacts.id, input.id));
      return { success: true };
    }),
});
