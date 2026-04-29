import { z } from "zod";
import { router, protectedProcedure } from "./_core/trpc";
import { getDb } from "./db";
import { alcoholCertifications, alcoholQuizAttempts, alcoholIncidents } from "../drizzle/schema";
import { eq, and, desc } from "drizzle-orm";

async function requireDb() {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db;
}

// ─── Quiz Questions (Wisconsin-specific) ─────────────────────────────────────
export const QUIZ_QUESTIONS = [
  {
    id: 1,
    category: "Legal Age & ID",
    question: "What is the legal drinking age in Wisconsin?",
    options: ["18", "19", "21", "25"],
    correctIndex: 2,
  },
  {
    id: 2,
    category: "Legal Age & ID",
    question: "Which of the following is NOT an acceptable form of ID for purchasing alcohol in Wisconsin?",
    options: ["Wisconsin driver's license", "US passport", "Student ID card", "Military ID"],
    correctIndex: 2,
  },
  {
    id: 3,
    category: "Legal Age & ID",
    question: "In Wisconsin, a minor accompanied by a parent or legal guardian may be served alcohol.",
    options: ["True — parent must be present and give consent", "False — no one under 21 may be served", "Only in private residences", "Only with a doctor's note"],
    correctIndex: 0,
  },
  {
    id: 4,
    category: "Fake ID Detection",
    question: "Which is a common red flag for a fake ID?",
    options: ["The photo looks like the person", "The ID has a holographic overlay", "The ID feels thinner than normal or has uneven edges", "The expiration date is in the future"],
    correctIndex: 2,
  },
  {
    id: 5,
    category: "Fake ID Detection",
    question: "When checking a Wisconsin driver's license, what feature should you verify?",
    options: ["The color of the background", "UV-reactive features and microprinting", "The person's hair color", "The zip code"],
    correctIndex: 1,
  },
  {
    id: 6,
    category: "Signs of Intoxication",
    question: "Which of the following is a sign that a patron may be intoxicated?",
    options: ["Ordering water", "Slurred speech and loss of coordination", "Eating food with their drink", "Talking to other patrons"],
    correctIndex: 1,
  },
  {
    id: 7,
    category: "Signs of Intoxication",
    question: "What is the best approach when you notice a patron becoming intoxicated?",
    options: ["Wait until they order another drink to decide", "Slow service, offer food and water, and prepare to cut off", "Ignore it unless they cause a scene", "Call the police immediately"],
    correctIndex: 1,
  },
  {
    id: 8,
    category: "Cut-off Procedures",
    question: "When cutting off a patron, what should you do?",
    options: ["Announce it loudly so other patrons know", "Be discreet, firm, and offer alternatives (water, food, ride home)", "Serve one more drink as a courtesy", "Ask other patrons to handle it"],
    correctIndex: 1,
  },
  {
    id: 9,
    category: "Cut-off Procedures",
    question: "If a cut-off patron becomes aggressive, what is the recommended action?",
    options: ["Serve them to calm them down", "Physically remove them yourself", "Get a manager involved and call law enforcement if needed", "Let them leave on their own even if driving"],
    correctIndex: 2,
  },
  {
    id: 10,
    category: "Penalties & Liability",
    question: "Under Wisconsin law, what is the penalty for a first offense of selling alcohol to a minor?",
    options: ["Warning only", "Fine of $100", "Fine up to $500 and possible license suspension", "Automatic jail time"],
    correctIndex: 2,
  },
  {
    id: 11,
    category: "Penalties & Liability",
    question: "Wisconsin's dram shop law means:",
    options: ["Bars must have a specific type of insurance", "An establishment can be held liable for damages caused by an intoxicated person they over-served", "Only the patron is responsible for their actions", "Bartenders cannot be personally fined"],
    correctIndex: 1,
  },
  {
    id: 12,
    category: "Penalties & Liability",
    question: "A server who personally serves a minor can face:",
    options: ["No personal consequences — only the business is liable", "Personal fines up to $500 and potential criminal charges", "Only a verbal warning from their employer", "Mandatory community service only"],
    correctIndex: 1,
  },
  {
    id: 13,
    category: "Refusal of Service",
    question: "You have the legal right to refuse service to someone who:",
    options: ["Is rude to staff", "Appears intoxicated", "Is under 21 without valid ID", "Both B and C"],
    correctIndex: 3,
  },
  {
    id: 14,
    category: "Refusal of Service",
    question: "When refusing service, which statement is most appropriate?",
    options: ["'You're too drunk, get out'", "'I'm sorry, I'm not able to serve you any more alcohol tonight. Can I get you some water or call a ride?'", "'My manager says no more'", "'You should have eaten before drinking'"],
    correctIndex: 1,
  },
  {
    id: 15,
    category: "Wisconsin Specific",
    question: "In the City of Appleton, what are the legal hours for alcohol sales?",
    options: ["6 AM to 2 AM", "8 AM to 2:30 AM", "6 AM to 2:30 AM", "No restrictions"],
    correctIndex: 0,
  },
  {
    id: 16,
    category: "Wisconsin Specific",
    question: "Wisconsin law requires that alcohol servers be at least what age?",
    options: ["16", "18", "21", "There is no minimum age"],
    correctIndex: 1,
  },
  {
    id: 17,
    category: "Wisconsin Specific",
    question: "Under Wisconsin's 'Absolute Sobriety' law, what is the BAC limit for underage drivers?",
    options: ["0.08%", "0.04%", "0.02%", "0.00%"],
    correctIndex: 3,
  },
  {
    id: 18,
    category: "Legal Age & ID",
    question: "If a patron's ID is expired, should you serve them?",
    options: ["Yes — expired IDs are still valid for age verification in Wisconsin", "No — an expired ID is not acceptable", "Only if it expired within the last 6 months", "Only if they look over 30"],
    correctIndex: 0,
  },
  {
    id: 19,
    category: "Signs of Intoxication",
    question: "Which factor does NOT affect how quickly a person becomes intoxicated?",
    options: ["Body weight", "Whether they've eaten", "The color of the drink", "Medications they're taking"],
    correctIndex: 2,
  },
  {
    id: 20,
    category: "Penalties & Liability",
    question: "If your establishment is found to have served a minor, what can happen to the liquor license?",
    options: ["Nothing — only the server is penalized", "The license can be suspended or revoked", "A small fine only", "The license is automatically renewed anyway"],
    correctIndex: 1,
  },
];

export const PASSING_SCORE = 16; // 80% of 20 questions
export const CERT_VALIDITY_DAYS = 365; // 1 year

// ─── Router ──────────────────────────────────────────────────────────────────
export const alcoholSafetyRouter = router({
  // Get quiz questions (without correct answers for the client)
  getQuizQuestions: protectedProcedure.query(() => {
    return QUIZ_QUESTIONS.map(({ correctIndex, ...q }) => q);
  }),

  // Submit quiz attempt
  submitQuiz: protectedProcedure
    .input(z.object({
      restaurantSlug: z.string(),
      answers: z.array(z.number()), // array of selected option indices
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();

      const { restaurantSlug, answers } = input;
      const employeeId = ctx.user.id;

      // Score the quiz
      let score = 0;
      for (let i = 0; i < QUIZ_QUESTIONS.length; i++) {
        if (answers[i] === QUIZ_QUESTIONS[i].correctIndex) score++;
      }
      const passed = score >= PASSING_SCORE;

      // Save attempt
      await db.insert(alcoholQuizAttempts).values({
        employeeId,
        restaurantSlug,
        score,
        totalQuestions: QUIZ_QUESTIONS.length,
        passed,
        answers: JSON.stringify(answers),
      });

      // If passed, create/update certification
      if (passed) {
        const now = new Date();
        const expiresAt = new Date(now.getTime() + CERT_VALIDITY_DAYS * 24 * 60 * 60 * 1000);

        await db.insert(alcoholCertifications).values({
          employeeId,
          restaurantSlug,
          completedAt: now,
          expiresAt,
          quizScore: score,
          status: "current",
        });
      }

      return {
        score,
        totalQuestions: QUIZ_QUESTIONS.length,
        passed,
        passingScore: PASSING_SCORE,
        correctAnswers: QUIZ_QUESTIONS.map(q => q.correctIndex),
      };
    }),

  // Get certifications for a restaurant
  getCertifications: protectedProcedure
    .input(z.object({ restaurantSlug: z.string() }))
    .query(async ({ input }) => {
      const db = await requireDb();

      const certs = await db
        .select()
        .from(alcoholCertifications)
        .where(eq(alcoholCertifications.restaurantSlug, input.restaurantSlug))
        .orderBy(desc(alcoholCertifications.completedAt));

      // Update status based on current date
      const now = new Date();
      const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;

      return certs.map(cert => {
        const expiresAt = new Date(cert.expiresAt);
        let status: "current" | "expiring_soon" | "expired" = "current";
        if (expiresAt < now) {
          status = "expired";
        } else if (expiresAt.getTime() - now.getTime() < thirtyDaysMs) {
          status = "expiring_soon";
        }
        return { ...cert, status };
      });
    }),

  // Get my certification status
  getMyCertification: protectedProcedure
    .input(z.object({ restaurantSlug: z.string() }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb();

      const certs = await db
        .select()
        .from(alcoholCertifications)
        .where(and(
          eq(alcoholCertifications.employeeId, ctx.user.id),
          eq(alcoholCertifications.restaurantSlug, input.restaurantSlug),
        ))
        .orderBy(desc(alcoholCertifications.completedAt))
        .limit(1);

      if (certs.length === 0) return null;

      const cert = certs[0];
      const now = new Date();
      const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
      const expiresAt = new Date(cert.expiresAt);
      let status: "current" | "expiring_soon" | "expired" = "current";
      if (expiresAt < now) status = "expired";
      else if (expiresAt.getTime() - now.getTime() < thirtyDaysMs) status = "expiring_soon";

      return { ...cert, status };
    }),

  // Get quiz history
  getQuizHistory: protectedProcedure
    .input(z.object({ restaurantSlug: z.string() }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb();

      return db
        .select()
        .from(alcoholQuizAttempts)
        .where(and(
          eq(alcoholQuizAttempts.employeeId, ctx.user.id),
          eq(alcoholQuizAttempts.restaurantSlug, input.restaurantSlug),
        ))
        .orderBy(desc(alcoholQuizAttempts.attemptedAt));
    }),

  // ─── Incidents ──────────────────────────────────────────────────────────────
  getIncidents: protectedProcedure
    .input(z.object({ restaurantSlug: z.string() }))
    .query(async ({ input }) => {
      const db = await requireDb();

      return db
        .select()
        .from(alcoholIncidents)
        .where(eq(alcoholIncidents.restaurantSlug, input.restaurantSlug))
        .orderBy(desc(alcoholIncidents.createdAt));
    }),

  createIncident: protectedProcedure
    .input(z.object({
      restaurantSlug: z.string(),
      date: z.string(),
      time: z.string().optional(),
      employeeName: z.string().optional(),
      incidentType: z.enum(["underage_attempt", "fake_id", "over_service", "refusal", "other"]),
      description: z.string(),
      outcome: z.string().optional(),
      idConfiscated: z.boolean().optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();

      const result = await db.insert(alcoholIncidents).values({
        restaurantSlug: input.restaurantSlug,
        date: input.date,
        time: input.time ?? null,
        employeeId: ctx.user.id,
        employeeName: input.employeeName ?? ctx.user.name ?? "Unknown",
        incidentType: input.incidentType,
        description: input.description,
        outcome: input.outcome ?? null,
        idConfiscated: input.idConfiscated ?? false,
        notes: input.notes ?? null,
      });

      return { id: result[0].insertId };
    }),

  deleteIncident: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = await requireDb();

      await db.delete(alcoholIncidents).where(eq(alcoholIncidents.id, input.id));
      return { success: true };
    }),
});
