import { z } from "zod";
import { router, managerProcedure, protectedProcedure } from "./_core/trpc";
import { getDb } from "./db";
import { checklistTemplates, checklistCompletions } from "../drizzle/schema";
import { eq, and, desc, sql, gte } from "drizzle-orm";

export const checklistsRouter = router({
  // List templates for a restaurant
  listTemplates: protectedProcedure
    .input(z.object({ restaurantSlug: z.string() }))
    .query(async ({ input }) => {
      const db = (await getDb())!;
      return db.select().from(checklistTemplates)
        .where(and(eq(checklistTemplates.restaurantSlug, input.restaurantSlug), eq(checklistTemplates.isActive, true)))
        .orderBy(checklistTemplates.category, checklistTemplates.name);
    }),

  // Get single template
  getTemplate: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const db = (await getDb())!;
      const [t] = await db.select().from(checklistTemplates).where(eq(checklistTemplates.id, input.id));
      return t || null;
    }),

  // Create template (manager+)
  createTemplate: managerProcedure
    .input(z.object({
      restaurantSlug: z.string(),
      name: z.string(),
      category: z.string(),
      tasks: z.array(z.object({ id: z.string(), label: z.string(), requiresTemp: z.boolean().optional(), requiresNote: z.boolean().optional() })),
    }))
    .mutation(async ({ input }) => {
      const db = (await getDb())!;
      const [result] = await db.insert(checklistTemplates).values({
        restaurantSlug: input.restaurantSlug,
        name: input.name,
        category: input.category,
        tasks: input.tasks,
      });
      return { id: result.insertId };
    }),

  // Update template (manager+)
  updateTemplate: managerProcedure
    .input(z.object({
      id: z.number(),
      name: z.string().optional(),
      category: z.string().optional(),
      tasks: z.array(z.object({ id: z.string(), label: z.string(), requiresTemp: z.boolean().optional(), requiresNote: z.boolean().optional() })).optional(),
      isActive: z.boolean().optional(),
    }))
    .mutation(async ({ input }) => {
      const db = (await getDb())!;
      const updates: any = {};
      if (input.name !== undefined) updates.name = input.name;
      if (input.category !== undefined) updates.category = input.category;
      if (input.tasks !== undefined) updates.tasks = input.tasks;
      if (input.isActive !== undefined) updates.isActive = input.isActive;
      await db.update(checklistTemplates).set(updates).where(eq(checklistTemplates.id, input.id));
      return { success: true };
    }),

  // Delete template (soft delete)
  deleteTemplate: managerProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = (await getDb())!;
      await db.update(checklistTemplates).set({ isActive: false }).where(eq(checklistTemplates.id, input.id));
      return { success: true };
    }),

  // Record completion
  recordCompletion: protectedProcedure
    .input(z.object({
      templateId: z.number(),
      restaurantSlug: z.string(),
      completedByName: z.string(),
      shiftType: z.string(),
      taskResults: z.array(z.object({
        taskId: z.string(),
        completed: z.boolean(),
        tempValue: z.string().optional(),
        note: z.string().optional(),
        // Per-task employee attribution
        completedByUserId: z.number().nullable().optional(),
        completedByName: z.string().optional(),
        completedAt: z.string().optional(), // ISO timestamp
      })),
      notes: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = (await getDb())!;
      const total = input.taskResults.length;
      const completed = input.taskResults.filter(t => t.completed).length;
      const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
      const [result] = await db.insert(checklistCompletions).values({
        templateId: input.templateId,
        restaurantSlug: input.restaurantSlug,
        completedByUserId: ctx.user?.id ?? null,
        completedByName: input.completedByName,
        shiftType: input.shiftType,
        taskResults: input.taskResults,
        completionPercentage: pct,
        notes: input.notes || null,
      });
      return { id: result.insertId, completionPercentage: pct };
    }),

  // List completions (history)
  listCompletions: protectedProcedure
    .input(z.object({
      restaurantSlug: z.string(),
      templateId: z.number().optional(),
      limit: z.number().optional().default(50),
    }))
    .query(async ({ input }) => {
      const db = (await getDb())!;
      const conditions = [eq(checklistCompletions.restaurantSlug, input.restaurantSlug)];
      if (input.templateId) conditions.push(eq(checklistCompletions.templateId, input.templateId));
      return db.select().from(checklistCompletions)
        .where(and(...conditions))
        .orderBy(desc(checklistCompletions.completedAt))
        .limit(input.limit);
    }),

  // Dashboard: today's completion status across all checklists
  getDashboard: protectedProcedure
    .input(z.object({ restaurantSlug: z.string() }))
    .query(async ({ input }) => {
      const db = (await getDb())!;
      const templates = await db.select().from(checklistTemplates)
        .where(and(eq(checklistTemplates.restaurantSlug, input.restaurantSlug), eq(checklistTemplates.isActive, true)));

      // Get today's completions
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      const todayCompletions = await db!.select().from(checklistCompletions)
        .where(and(
          eq(checklistCompletions.restaurantSlug, input.restaurantSlug),
          gte(checklistCompletions.completedAt, todayStart),
        ))
        .orderBy(desc(checklistCompletions.completedAt));

      return templates.map(t => {
        const completions = todayCompletions.filter(c => c.templateId === t.id);
        return {
          template: t,
          todayCompletions: completions,
          isCompletedToday: completions.length > 0,
          latestCompletion: completions[0] || null,
        };
      });
    }),
});
