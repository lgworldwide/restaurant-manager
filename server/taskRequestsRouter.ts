import { z } from "zod";
import { router, managerProcedure, protectedProcedure } from "./_core/trpc";
import { getDb } from "./db";
import { taskRequests, taskRequestNotes, taskRequestFiles } from "../drizzle/schema";
import { eq, and, desc } from "drizzle-orm";

export const taskRequestsRouter = router({
  list: protectedProcedure
    .input(z.object({ restaurantSlug: z.string(), status: z.string().optional(), category: z.string().optional() }))
    .query(async ({ input }) => {
      const db = (await getDb())!;
      const conditions = [eq(taskRequests.restaurantSlug, input.restaurantSlug)];
      if (input.status) conditions.push(eq(taskRequests.status, input.status));
      if (input.category) conditions.push(eq(taskRequests.category, input.category));
      return db.select().from(taskRequests).where(and(...conditions)).orderBy(desc(taskRequests.createdAt));
    }),

  getById: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const db = (await getDb())!;
      const [task] = await db.select().from(taskRequests).where(eq(taskRequests.id, input.id));
      if (!task) return null;
      const notes = await db.select().from(taskRequestNotes).where(eq(taskRequestNotes.taskRequestId, input.id)).orderBy(desc(taskRequestNotes.createdAt));
      const files = await db.select().from(taskRequestFiles).where(eq(taskRequestFiles.taskRequestId, input.id));
      return { ...task, notes, files };
    }),

  create: protectedProcedure
    .input(z.object({
      restaurantSlug: z.string(),
      category: z.string(),
      requesterName: z.string().optional(),
      requesterContact: z.string().optional(),
      description: z.string().optional(),
      priority: z.string().optional(),
      assignedTo: z.string().optional(),
      dueDate: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const db = (await getDb())!;
      const [result] = await db.insert(taskRequests).values({
        restaurantSlug: input.restaurantSlug,
        category: input.category,
        requesterName: input.requesterName || null,
        requesterContact: input.requesterContact || null,
        description: input.description || null,
        priority: input.priority || "medium",
        assignedTo: input.assignedTo || null,
        dueDate: input.dueDate ? new Date(input.dueDate) : null,
        dateReceived: new Date(),
      });
      return { id: result.insertId };
    }),

  update: managerProcedure
    .input(z.object({
      id: z.number(),
      category: z.string().optional(),
      requesterName: z.string().optional(),
      requesterContact: z.string().optional(),
      description: z.string().optional(),
      priority: z.string().optional(),
      assignedTo: z.string().optional(),
      status: z.string().optional(),
      dueDate: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const db = (await getDb())!;
      const { id, ...updates } = input;
      const setObj: any = {};
      for (const [key, val] of Object.entries(updates)) {
        if (val !== undefined) {
          if (key === "dueDate") setObj[key] = new Date(val as string);
          else setObj[key] = val;
        }
      }
      if (Object.keys(setObj).length > 0) {
        await db.update(taskRequests).set(setObj).where(eq(taskRequests.id, id));
      }
      return { success: true };
    }),

  delete: managerProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = (await getDb())!;
      await db.delete(taskRequestNotes).where(eq(taskRequestNotes.taskRequestId, input.id));
      await db.delete(taskRequestFiles).where(eq(taskRequestFiles.taskRequestId, input.id));
      await db.delete(taskRequests).where(eq(taskRequests.id, input.id));
      return { success: true };
    }),

  addNote: protectedProcedure
    .input(z.object({ taskRequestId: z.number(), authorName: z.string(), content: z.string() }))
    .mutation(async ({ input }) => {
      const db = (await getDb())!;
      const [result] = await db.insert(taskRequestNotes).values({
        taskRequestId: input.taskRequestId,
        authorName: input.authorName,
        content: input.content,
      });
      return { id: result.insertId };
    }),

  addFile: protectedProcedure
    .input(z.object({ taskRequestId: z.number(), fileUrl: z.string(), fileKey: z.string(), fileName: z.string().optional() }))
    .mutation(async ({ input }) => {
      const db = (await getDb())!;
      const [result] = await db.insert(taskRequestFiles).values({
        taskRequestId: input.taskRequestId,
        fileUrl: input.fileUrl,
        fileKey: input.fileKey,
        fileName: input.fileName || null,
      });
      return { id: result.insertId };
    }),

  getSummary: protectedProcedure
    .input(z.object({ restaurantSlug: z.string() }))
    .query(async ({ input }) => {
      const db = (await getDb())!;
      const all = await db.select().from(taskRequests).where(eq(taskRequests.restaurantSlug, input.restaurantSlug));
      return {
        total: all.length,
        byStatus: {
          new: all.filter(t => t.status === "new").length,
          in_progress: all.filter(t => t.status === "in_progress").length,
          waiting: all.filter(t => t.status === "waiting").length,
          resolved: all.filter(t => t.status === "resolved").length,
        },
        byPriority: {
          urgent: all.filter(t => t.priority === "urgent").length,
          high: all.filter(t => t.priority === "high").length,
          medium: all.filter(t => t.priority === "medium").length,
          low: all.filter(t => t.priority === "low").length,
        },
      };
    }),
});
