/**
 * timecardRouter.test.ts
 * Tests for the Sangrias weekly schedule CSV parser and overtime calculator.
 */
import { describe, it, expect } from "vitest";
import { parseSangriasTimecardCsv } from "./timecardRouter";

// ─── parseSangriasTimecardCsv ─────────────────────────────────────────────────

describe("parseSangriasTimecardCsv", () => {
  const HEADER = "EMPLOYEE,SUNDAY,MONDAY,TUESDAY,WEDNESDAY,THURSDAY,FRIDAY,SATURDAY";
  const DATES  = ",4/12/2026,4/13/2026,4/14/2026,4/15/2026,4/16/2026,4/17/2026,4/18/2026";

  function makeCSV(rows: string[]): string {
    return [HEADER, DATES, ...rows].join("\n");
  }

  it("parses a simple single-shift row", () => {
    const csv = makeCSV(["John Smith,,9-3,,,,,"]);
    const { shifts, errors } = parseSangriasTimecardCsv(csv);
    expect(errors.filter(e => !e.startsWith("Could not parse"))).toHaveLength(0);
    expect(shifts).toHaveLength(1);
    const s = shifts[0];
    expect(s.employeeName).toBe("John Smith");
    expect(s.startTime).toBe("09:00");
    expect(s.endTime).toBe("15:00");
    expect(s.hoursWorked).toBe(6);
    expect(s.dayName).toBe("MONDAY");
  });

  it("parses multiple shifts in one cell (split by /)", () => {
    const csv = makeCSV(["Jane Doe,,9-3 / 5-10,,,,,"]);
    const { shifts } = parseSangriasTimecardCsv(csv);
    expect(shifts).toHaveLength(2);
    expect(shifts[0].startTime).toBe("09:00");
    expect(shifts[0].endTime).toBe("15:00");
    expect(shifts[1].startTime).toBe("17:00");
    expect(shifts[1].endTime).toBe("22:00");
  });

  it("parses shifts across multiple days", () => {
    const csv = makeCSV(["Alice,,9-3,,9-3,,9-3,"]);
    const { shifts } = parseSangriasTimecardCsv(csv);
    expect(shifts).toHaveLength(3);
    expect(shifts.map(s => s.dayName)).toEqual(["MONDAY", "WEDNESDAY", "FRIDAY"]);
  });

  it("handles time ranges with minutes (H:MM-H:MM)", () => {
    const csv = makeCSV(["Bob,,9:30-3:30,,,,,"]);
    const { shifts } = parseSangriasTimecardCsv(csv);
    expect(shifts).toHaveLength(1);
    expect(shifts[0].startTime).toBe("09:30");
    expect(shifts[0].endTime).toBe("15:30");
    expect(shifts[0].hoursWorked).toBe(6);
  });

  it("resolves PM hours correctly (1-4 → PM)", () => {
    const csv = makeCSV(["Carlos,,,,5-10,,,"]);
    const { shifts } = parseSangriasTimecardCsv(csv);
    expect(shifts).toHaveLength(1);
    expect(shifts[0].startTime).toBe("17:00");
    expect(shifts[0].endTime).toBe("22:00");
    expect(shifts[0].hoursWorked).toBe(5);
  });

  it("skips empty cells", () => {
    const csv = makeCSV(["Maria,,,,,,,"]);
    const { shifts } = parseSangriasTimecardCsv(csv);
    expect(shifts).toHaveLength(0);
  });

  it("returns week start and end dates", () => {
    const csv = makeCSV(["Test,,9-3,,,,,"]);
    const { weekStart, weekEnd } = parseSangriasTimecardCsv(csv);
    expect(weekStart.getMonth()).toBe(3); // April (0-indexed)
    expect(weekStart.getDate()).toBe(12);
    expect(weekEnd.getDate()).toBe(18);
  });

  it("handles multiple employees", () => {
    const csv = makeCSV([
      "Alice,,9-3,,,,",
      "Bob,,,9-3,,,",
    ]);
    const { shifts } = parseSangriasTimecardCsv(csv);
    expect(shifts.filter(s => s.employeeName === "Alice")).toHaveLength(1);
    expect(shifts.filter(s => s.employeeName === "Bob")).toHaveLength(1);
  });

  it("records parse errors for invalid time ranges", () => {
    const csv = makeCSV(["Dave,,abc,,,,,"]);
    const { shifts, errors } = parseSangriasTimecardCsv(csv);
    expect(shifts).toHaveLength(0);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0]).toContain("abc");
  });

  it("returns empty result for CSV with too few rows", () => {
    const { shifts, errors } = parseSangriasTimecardCsv("EMPLOYEE,SUNDAY");
    expect(shifts).toHaveLength(0);
    expect(errors.length).toBeGreaterThan(0);
  });

  it("parses the real Sangrias format (10-4 shift)", () => {
    const csv = makeCSV(["Maria,,10-4,,,,,"]);
    const { shifts } = parseSangriasTimecardCsv(csv);
    expect(shifts).toHaveLength(1);
    expect(shifts[0].startTime).toBe("10:00");
    expect(shifts[0].endTime).toBe("16:00");
    expect(shifts[0].hoursWorked).toBe(6);
  });
});
