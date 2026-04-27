import { z } from "zod";
import { router, managerProcedure, protectedProcedure } from "./_core/trpc";
import { getDb } from "./db";
import { weddings, weddingStaffAssignments, weddingFiles } from "../drizzle/schema";
import { eq, and, desc, gte, lte, sql } from "drizzle-orm";

export const weddingsRouter = router({
  list: protectedProcedure
    .input(z.object({ restaurantSlug: z.string(), pipelineStage: z.string().optional() }))
    .query(async ({ input }) => {
      const db = (await getDb())!;
      const conditions = [eq(weddings.restaurantSlug, input.restaurantSlug)];
      if (input.pipelineStage) conditions.push(eq(weddings.pipelineStage, input.pipelineStage));
      return db.select().from(weddings).where(and(...conditions)).orderBy(desc(weddings.weddingDate));
    }),

  getById: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const db = (await getDb())!;
      const [wedding] = await db.select().from(weddings).where(eq(weddings.id, input.id));
      if (!wedding) return null;
      const staff = await db.select().from(weddingStaffAssignments).where(eq(weddingStaffAssignments.weddingId, input.id));
      const files = await db.select().from(weddingFiles).where(eq(weddingFiles.weddingId, input.id)).orderBy(desc(weddingFiles.createdAt));
      return { ...wedding, staff, files };
    }),

  create: managerProcedure
    .input(z.object({
      restaurantSlug: z.string(),
      brideName: z.string().optional(),
      groomName: z.string().optional(),
      weddingDate: z.string(),
      weddingTime: z.string().optional(),
      guestCount: z.number().optional(),
      contactName: z.string().optional(),
      contactPhone: z.string().optional(),
      contactEmail: z.string().optional(),
      venueName: z.string().optional(),
      venueContactName: z.string().optional(),
      venuePhone: z.string().optional(),
      venueEmail: z.string().optional(),
      venueAddress: z.string().optional(),
      totalAmount: z.string().optional(),
      depositAmount: z.string().optional(),
      allergies: z.string().optional(),
      specialRequests: z.string().optional(),
      menuDetails: z.string().optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const db = (await getDb())!;
      const [result] = await db.insert(weddings).values({
        restaurantSlug: input.restaurantSlug,
        brideName: input.brideName || null,
        groomName: input.groomName || null,
        weddingDate: new Date(input.weddingDate),
        weddingTime: input.weddingTime || null,
        guestCount: input.guestCount ?? null,
        contactName: input.contactName || null,
        contactPhone: input.contactPhone || null,
        contactEmail: input.contactEmail || null,
        venueName: input.venueName || null,
        venueContactName: input.venueContactName || null,
        venuePhone: input.venuePhone || null,
        venueEmail: input.venueEmail || null,
        venueAddress: input.venueAddress || null,
        totalAmount: input.totalAmount || null,
        depositAmount: input.depositAmount || null,
        allergies: input.allergies || null,
        specialRequests: input.specialRequests || null,
        menuDetails: input.menuDetails || null,
        notes: input.notes || null,
      });
      return { id: result.insertId };
    }),

  update: managerProcedure
    .input(z.object({
      id: z.number(),
      brideName: z.string().optional(),
      groomName: z.string().optional(),
      weddingDate: z.string().optional(),
      weddingTime: z.string().optional(),
      guestCount: z.number().optional(),
      contactName: z.string().optional(),
      contactPhone: z.string().optional(),
      contactEmail: z.string().optional(),
      venueName: z.string().optional(),
      venueContactName: z.string().optional(),
      venuePhone: z.string().optional(),
      venueEmail: z.string().optional(),
      venueAddress: z.string().optional(),
      paymentStatus: z.string().optional(),
      totalAmount: z.string().optional(),
      depositAmount: z.string().optional(),
      allergies: z.string().optional(),
      specialRequests: z.string().optional(),
      menuDetails: z.string().optional(),
      pipelineStage: z.string().optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const db = (await getDb())!;
      const { id, ...updates } = input;
      const setObj: any = {};
      for (const [key, val] of Object.entries(updates)) {
        if (val !== undefined) {
          if (key === "weddingDate") setObj[key] = new Date(val as string);
          else setObj[key] = val;
        }
      }
      if (Object.keys(setObj).length > 0) {
        await db.update(weddings).set(setObj).where(eq(weddings.id, id));
      }
      return { success: true };
    }),

  delete: managerProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = (await getDb())!;
      await db.delete(weddingStaffAssignments).where(eq(weddingStaffAssignments.weddingId, input.id));
      await db.delete(weddingFiles).where(eq(weddingFiles.weddingId, input.id));
      await db.delete(weddings).where(eq(weddings.id, input.id));
      return { success: true };
    }),

  // Staff assignments
  assignStaff: managerProcedure
    .input(z.object({ weddingId: z.number(), employeeId: z.number(), role: z.string().optional(), notes: z.string().optional() }))
    .mutation(async ({ input }) => {
      const db = (await getDb())!;
      const [result] = await db.insert(weddingStaffAssignments).values({
        weddingId: input.weddingId,
        employeeId: input.employeeId,
        role: input.role || null,
        notes: input.notes || null,
      });
      return { id: result.insertId };
    }),

  removeStaff: managerProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = (await getDb())!;
      await db.delete(weddingStaffAssignments).where(eq(weddingStaffAssignments.id, input.id));
      return { success: true };
    }),

  // File management
  addFile: managerProcedure
    .input(z.object({
      weddingId: z.number(),
      fileType: z.string(),
      fileUrl: z.string(),
      fileKey: z.string(),
      fileName: z.string().optional(),
      uploadedByName: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const db = (await getDb())!;
      const [result] = await db.insert(weddingFiles).values({
        weddingId: input.weddingId,
        fileType: input.fileType,
        fileUrl: input.fileUrl,
        fileKey: input.fileKey,
        fileName: input.fileName || null,
        uploadedByName: input.uploadedByName || null,
      });
      return { id: result.insertId };
    }),

  removeFile: managerProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = (await getDb())!;
      await db.delete(weddingFiles).where(eq(weddingFiles.id, input.id));
      return { success: true };
    }),

  // Pipeline summary for dashboard
  getPipelineSummary: protectedProcedure
    .input(z.object({ restaurantSlug: z.string() }))
    .query(async ({ input }) => {
      const db = (await getDb())!;
      const all = await db.select().from(weddings).where(eq(weddings.restaurantSlug, input.restaurantSlug));
      const stages = ["inquiry", "consultation", "proposal", "contract", "planning", "event_day", "follow_up"];
      const summary = stages.map(stage => ({
        stage,
        count: all.filter(w => w.pipelineStage === stage).length,
        weddings: all.filter(w => w.pipelineStage === stage),
      }));
      const upcoming = all
        .filter(w => new Date(w.weddingDate) >= new Date())
        .sort((a, b) => new Date(a.weddingDate).getTime() - new Date(b.weddingDate).getTime())
        .slice(0, 5);
      const paymentIssues = all.filter(w => w.paymentStatus === "overdue" || w.paymentStatus === "balance_due");
      return { summary, upcoming, paymentIssues, total: all.length };
    }),
});
