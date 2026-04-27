import { z } from "zod";
import { router, managerProcedure, protectedProcedure } from "./_core/trpc";
import { getDb } from "./db";
import { employeeTickets, employeeTicketMessages } from "../drizzle/schema";
import { eq, and, desc } from "drizzle-orm";

export const employeeTicketsRouter = router({
  list: protectedProcedure
    .input(z.object({ restaurantSlug: z.string(), status: z.string().optional(), myOnly: z.boolean().optional() }))
    .query(async ({ input, ctx }) => {
      const db = (await getDb())!;
      const conditions = [eq(employeeTickets.restaurantSlug, input.restaurantSlug)];
      if (input.status) conditions.push(eq(employeeTickets.status, input.status));
      if (input.myOnly && ctx.user) conditions.push(eq(employeeTickets.submittedByUserId, ctx.user.id));
      return db.select().from(employeeTickets).where(and(...conditions)).orderBy(desc(employeeTickets.createdAt));
    }),

  getById: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input, ctx }) => {
      const db = (await getDb())!;
      const [ticket] = await db.select().from(employeeTickets).where(eq(employeeTickets.id, input.id));
      if (!ticket) return null;
      const isManager = ctx.user?.role === "owner" || ctx.user?.role === "admin" || ctx.user?.role === "manager";
      const messages = await db.select().from(employeeTicketMessages)
        .where(eq(employeeTicketMessages.ticketId, input.id))
        .orderBy(employeeTicketMessages.createdAt);
      // Filter internal notes for non-managers
      const filteredMessages = isManager ? messages : messages.filter(m => !m.isInternalNote);
      return { ...ticket, messages: filteredMessages };
    }),

  create: protectedProcedure
    .input(z.object({
      restaurantSlug: z.string(),
      category: z.string(),
      subject: z.string(),
      description: z.string().optional(),
      priority: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = (await getDb())!;
      const [result] = await db.insert(employeeTickets).values({
        restaurantSlug: input.restaurantSlug,
        submittedByUserId: ctx.user?.id ?? null,
        submittedByName: ctx.user?.name || "Unknown",
        category: input.category,
        subject: input.subject,
        description: input.description || null,
        priority: input.priority || "medium",
      });
      return { id: result.insertId };
    }),

  update: managerProcedure
    .input(z.object({
      id: z.number(),
      status: z.string().optional(),
      priority: z.string().optional(),
      assignedTo: z.string().optional(),
      isSensitive: z.boolean().optional(),
    }))
    .mutation(async ({ input }) => {
      const db = (await getDb())!;
      const { id, ...updates } = input;
      const setObj: any = {};
      for (const [key, val] of Object.entries(updates)) {
        if (val !== undefined) setObj[key] = val;
      }
      if (Object.keys(setObj).length > 0) {
        await db.update(employeeTickets).set(setObj).where(eq(employeeTickets.id, id));
      }
      return { success: true };
    }),

  addMessage: protectedProcedure
    .input(z.object({
      ticketId: z.number(),
      content: z.string(),
      isInternalNote: z.boolean().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = (await getDb())!;
      const role = ctx.user?.role || "employee";
      const authorRole = (role === "owner" || role === "admin" || role === "manager") ? "manager" : "employee";
      const [result] = await db.insert(employeeTicketMessages).values({
        ticketId: input.ticketId,
        authorName: ctx.user?.name || "Unknown",
        authorRole,
        content: input.content,
        isInternalNote: input.isInternalNote || false,
      });
      return { id: result.insertId };
    }),

  getSummary: protectedProcedure
    .input(z.object({ restaurantSlug: z.string() }))
    .query(async ({ input }) => {
      const db = (await getDb())!;
      const all = await db.select().from(employeeTickets).where(eq(employeeTickets.restaurantSlug, input.restaurantSlug));
      return {
        total: all.length,
        open: all.filter(t => t.status !== "resolved").length,
        byStatus: {
          submitted: all.filter(t => t.status === "submitted").length,
          acknowledged: all.filter(t => t.status === "acknowledged").length,
          in_progress: all.filter(t => t.status === "in_progress").length,
          resolved: all.filter(t => t.status === "resolved").length,
        },
        sensitive: all.filter(t => t.isSensitive).length,
      };
    }),
});
