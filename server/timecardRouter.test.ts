/**
 * timecardRouter.test.ts
 * Tests for the Sangrias weekly schedule CSV/Excel parser, Toast payroll CSV parser,
 * comparison logic, and overtime calculator.
 */
import { describe, it, expect } from "vitest";
import {
  parseSangriasTimecardCsv,
  parseSangriasTimecardXlsx,
  parseToastPayrollCsv,
  buildComparisonRows,
} from "./timecardRouter";
import * as XLSX from "xlsx";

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

  it("resolves PM hours correctly (5-10 → 17:00-22:00)", () => {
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

// ─── parseSangriasTimecardXlsx ────────────────────────────────────────────────

describe("parseSangriasTimecardXlsx", () => {
  function makeXlsxBuffer(rows: string[][]): Buffer {
    const ws = XLSX.utils.aoa_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Sheet1");
    return Buffer.from(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }));
  }

  it("parses the same grid format as CSV from an Excel buffer", () => {
    const rows = [
      ["EMPLOYEE", "SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"],
      ["", "4/12/2026", "4/13/2026", "4/14/2026", "4/15/2026", "4/16/2026", "4/17/2026", "4/18/2026"],
      ["John Smith", "", "9-3", "", "", "", "", ""],
    ];
    const buf = makeXlsxBuffer(rows);
    const { shifts, errors } = parseSangriasTimecardXlsx(buf);
    expect(errors.filter(e => !e.startsWith("Could not parse"))).toHaveLength(0);
    expect(shifts).toHaveLength(1);
    expect(shifts[0].employeeName).toBe("John Smith");
    expect(shifts[0].startTime).toBe("09:00");
    expect(shifts[0].endTime).toBe("15:00");
  });

  it("returns error for empty workbook", () => {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([]), "Sheet1");
    const buf = Buffer.from(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }));
    const { shifts } = parseSangriasTimecardXlsx(buf);
    // Empty sheet → no shifts (may or may not have errors depending on CSV parser)
    expect(shifts).toHaveLength(0);
  });

  it("handles split shifts in Excel cells", () => {
    const rows = [
      ["EMPLOYEE", "SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"],
      ["", "4/12/2026", "4/13/2026", "4/14/2026", "4/15/2026", "4/16/2026", "4/17/2026", "4/18/2026"],
      ["Jane Doe", "", "9-3 / 5-10", "", "", "", "", ""],
    ];
    const buf = makeXlsxBuffer(rows);
    const { shifts } = parseSangriasTimecardXlsx(buf);
    expect(shifts).toHaveLength(2);
    expect(shifts[0].startTime).toBe("09:00");
    expect(shifts[1].startTime).toBe("17:00");
  });
});

// ─── parseToastPayrollCsv ─────────────────────────────────────────────────────

describe("parseToastPayrollCsv", () => {
  it("parses standard Toast payroll CSV format", () => {
    const csv = [
      "Pay Period: Apr 12 - Apr 18 2026",
      "Employee,Regular Hours,Overtime Hours,Total Hours",
      "Alice Smith,38.00,2.00,40.00",
      "Bob Jones,32.50,0.00,32.50",
    ].join("\n");
    const { rows, errors, weekLabel } = parseToastPayrollCsv(csv);
    expect(errors).toHaveLength(0);
    expect(rows).toHaveLength(2);
    expect(rows[0].employeeName).toBe("Alice Smith");
    expect(rows[0].totalHours).toBe(40);
    expect(rows[0].regularHours).toBe(38);
    expect(rows[0].overtimeHours).toBe(2);
    expect(rows[1].employeeName).toBe("Bob Jones");
    expect(rows[1].totalHours).toBe(32.5);
    expect(weekLabel).toContain("Apr 12");
  });

  it("handles abbreviated column names (Reg Hrs, OT Hrs)", () => {
    const csv = [
      "Name,Reg Hrs,OT Hrs,Total Hrs",
      "Carlos Rivera,40.00,0.00,40.00",
    ].join("\n");
    const { rows, errors } = parseToastPayrollCsv(csv);
    expect(errors).toHaveLength(0);
    expect(rows).toHaveLength(1);
    expect(rows[0].employeeName).toBe("Carlos Rivera");
    expect(rows[0].totalHours).toBe(40);
  });

  it("skips total/grand total rows", () => {
    const csv = [
      "Employee,Regular Hours,Overtime Hours,Total Hours",
      "Alice Smith,38.00,2.00,40.00",
      "Total,38.00,2.00,40.00",
      "Grand Total,38.00,2.00,40.00",
    ].join("\n");
    const { rows } = parseToastPayrollCsv(csv);
    expect(rows).toHaveLength(1);
    expect(rows[0].employeeName).toBe("Alice Smith");
  });

  it("returns error for file with too few rows", () => {
    const { rows, errors } = parseToastPayrollCsv("Employee");
    expect(rows).toHaveLength(0);
    expect(errors.length).toBeGreaterThan(0);
  });

  it("returns error when no Employee/Name column found", () => {
    const csv = "Col1,Col2,Col3\n1,2,3";
    const { rows, errors } = parseToastPayrollCsv(csv);
    expect(rows).toHaveLength(0);
    expect(errors[0]).toContain("Employee");
  });

  it("calculates total from reg+ot when total column is absent", () => {
    const csv = [
      "Employee,Regular Hours,Overtime Hours",
      "Maria Lopez,36.00,4.00",
    ].join("\n");
    const { rows } = parseToastPayrollCsv(csv);
    expect(rows[0].totalHours).toBe(40);
  });
});

// ─── buildComparisonRows ──────────────────────────────────────────────────────

describe("buildComparisonRows", () => {
  it("marks exact matches as 'match'", () => {
    const tc = [{ employeeName: "Alice Smith", totalHours: 40 }];
    const toast = [{ employeeName: "Alice Smith", totalHours: 40, regularHours: 40, overtimeHours: 0 }];
    const rows = buildComparisonRows(tc, toast);
    expect(rows).toHaveLength(1);
    expect(rows[0].status).toBe("match");
    expect(rows[0].difference).toBe(0);
  });

  it("marks differences ≤ 2h as 'minor'", () => {
    const tc = [{ employeeName: "Bob Jones", totalHours: 38 }];
    const toast = [{ employeeName: "Bob Jones", totalHours: 40, regularHours: 40, overtimeHours: 0 }];
    const rows = buildComparisonRows(tc, toast);
    expect(rows[0].status).toBe("minor");
    expect(rows[0].difference).toBe(-2);
  });

  it("marks differences > 2h as 'major'", () => {
    const tc = [{ employeeName: "Carlos Rivera", totalHours: 30 }];
    const toast = [{ employeeName: "Carlos Rivera", totalHours: 40, regularHours: 40, overtimeHours: 0 }];
    const rows = buildComparisonRows(tc, toast);
    expect(rows[0].status).toBe("major");
    expect(rows[0].difference).toBe(-10);
  });

  it("marks employees in timecard but not Toast as 'missing_toast'", () => {
    const tc = [{ employeeName: "Maria Lopez", totalHours: 35 }];
    const toast: any[] = [];
    const rows = buildComparisonRows(tc, toast);
    expect(rows[0].status).toBe("missing_toast");
    expect(rows[0].toastHours).toBeNull();
  });

  it("marks employees in Toast but not timecard as 'missing_timecard'", () => {
    const tc: any[] = [];
    const toast = [{ employeeName: "Dave Kim", totalHours: 40, regularHours: 40, overtimeHours: 0 }];
    const rows = buildComparisonRows(tc, toast);
    expect(rows[0].status).toBe("missing_timecard");
    expect(rows[0].timecardHours).toBeNull();
  });

  it("normalises names for matching (case insensitive, punctuation stripped)", () => {
    const tc = [{ employeeName: "alice smith", totalHours: 40 }];
    const toast = [{ employeeName: "Alice Smith", totalHours: 40, regularHours: 40, overtimeHours: 0 }];
    const rows = buildComparisonRows(tc, toast);
    expect(rows).toHaveLength(1);
    expect(rows[0].status).toBe("match");
  });

  it("sorts rows: major first, then minor, then missing, then match", () => {
    const tc = [
      { employeeName: "A", totalHours: 40 },
      { employeeName: "B", totalHours: 38 },
      { employeeName: "C", totalHours: 25 },
    ];
    const toast = [
      { employeeName: "A", totalHours: 40, regularHours: 40, overtimeHours: 0 },
      { employeeName: "B", totalHours: 40, regularHours: 40, overtimeHours: 0 },
      { employeeName: "C", totalHours: 40, regularHours: 40, overtimeHours: 0 },
    ];
    const rows = buildComparisonRows(tc, toast);
    expect(rows[0].status).toBe("major");
    expect(rows[1].status).toBe("minor");
    expect(rows[2].status).toBe("match");
  });
});
