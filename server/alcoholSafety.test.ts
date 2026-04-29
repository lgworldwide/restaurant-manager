import { describe, it, expect } from "vitest";
import { QUIZ_QUESTIONS, PASSING_SCORE, CERT_VALIDITY_DAYS } from "./alcoholSafetyRouter";

describe("Alcohol Safety Quiz", () => {
  it("has 20 questions", () => {
    expect(QUIZ_QUESTIONS.length).toBe(20);
  });

  it("each question has 4 options", () => {
    for (const q of QUIZ_QUESTIONS) {
      expect(q.options.length).toBe(4);
    }
  });

  it("each question has a valid correctIndex (0-3)", () => {
    for (const q of QUIZ_QUESTIONS) {
      expect(q.correctIndex).toBeGreaterThanOrEqual(0);
      expect(q.correctIndex).toBeLessThanOrEqual(3);
    }
  });

  it("passing score is 16 out of 20 (80%)", () => {
    expect(PASSING_SCORE).toBe(16);
  });

  it("certification validity is 365 days", () => {
    expect(CERT_VALIDITY_DAYS).toBe(365);
  });

  it("all questions have unique IDs", () => {
    const ids = QUIZ_QUESTIONS.map(q => q.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("covers all required categories", () => {
    const categories = new Set(QUIZ_QUESTIONS.map(q => q.category));
    expect(categories.has("Legal Age & ID")).toBe(true);
    expect(categories.has("Fake ID Detection")).toBe(true);
    expect(categories.has("Signs of Intoxication")).toBe(true);
    expect(categories.has("Cut-off Procedures")).toBe(true);
    expect(categories.has("Penalties & Liability")).toBe(true);
    expect(categories.has("Refusal of Service")).toBe(true);
    expect(categories.has("Wisconsin Specific")).toBe(true);
  });

  it("scoring: perfect score passes", () => {
    const correctAnswers = QUIZ_QUESTIONS.map(q => q.correctIndex);
    let score = 0;
    for (let i = 0; i < QUIZ_QUESTIONS.length; i++) {
      if (correctAnswers[i] === QUIZ_QUESTIONS[i].correctIndex) score++;
    }
    expect(score).toBe(20);
    expect(score >= PASSING_SCORE).toBe(true);
  });

  it("scoring: all wrong fails", () => {
    const wrongAnswers = QUIZ_QUESTIONS.map(q => (q.correctIndex + 1) % 4);
    let score = 0;
    for (let i = 0; i < QUIZ_QUESTIONS.length; i++) {
      if (wrongAnswers[i] === QUIZ_QUESTIONS[i].correctIndex) score++;
    }
    expect(score).toBe(0);
    expect(score >= PASSING_SCORE).toBe(false);
  });

  it("scoring: exactly 15 correct fails (below 80%)", () => {
    const answers = QUIZ_QUESTIONS.map((q, i) =>
      i < 15 ? q.correctIndex : (q.correctIndex + 1) % 4
    );
    let score = 0;
    for (let i = 0; i < QUIZ_QUESTIONS.length; i++) {
      if (answers[i] === QUIZ_QUESTIONS[i].correctIndex) score++;
    }
    expect(score).toBe(15);
    expect(score >= PASSING_SCORE).toBe(false);
  });

  it("scoring: exactly 16 correct passes (80%)", () => {
    const answers = QUIZ_QUESTIONS.map((q, i) =>
      i < 16 ? q.correctIndex : (q.correctIndex + 1) % 4
    );
    let score = 0;
    for (let i = 0; i < QUIZ_QUESTIONS.length; i++) {
      if (answers[i] === QUIZ_QUESTIONS[i].correctIndex) score++;
    }
    expect(score).toBe(16);
    expect(score >= PASSING_SCORE).toBe(true);
  });

  it("question about legal drinking age has correct answer 21", () => {
    const q = QUIZ_QUESTIONS.find(q => q.id === 1)!;
    expect(q.options[q.correctIndex]).toBe("21");
  });

  it("question about dram shop law references liability", () => {
    const q = QUIZ_QUESTIONS.find(q => q.id === 11)!;
    expect(q.options[q.correctIndex]).toContain("liable");
  });
});
