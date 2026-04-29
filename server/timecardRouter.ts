/**
 * timecardRouter.ts
 *
 * tRPC procedures for the Time Cards section:
 *  - employees.list / employees.get
 *  - roles.list / roles.upsert / roles.delete
 *  - entries.list / entries.create / entries.update / entries.delete
 *  - entries.importCsv   — parse Sangrias weekly schedule CSV
 *  - summary.byEmployee  — hours + pay + overtime by employee
 *  - summary.byWeek      — week-level roll-up
 *  - imports.list        — audit log of CSV uploads
 */
import { z } from "zod";
import { router, protectedProcedure, managerProcedure } from "./_core/trpc";
import { getDb } from "./db";
import {
  employees,
  employeeRoles,
  timecardEntries,
  timecardImports,
} from "../drizzle/schema";
import { eq, and, gte, lte, desc, asc, sql } from "drizzle-orm";
import { randomUUID } from "crypto";
import * as XLSX from "xlsx";
import { invokeLLM } from "./_core/llm";
import { storagePut } from "./storage";

async function requireDb() {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db;
}

// ─── CSV parsing helpers ──────────────────────────────────────────────────────

/**
 * Parse a time range string like "9-3", "9:30-5", "10:30-3", "5-10:30"
 * Returns { startTime: "09:00", endTime: "15:00", hours: 6 } or null if unparseable.
 */
function parseTimeRange(raw: string): { startTime: string; endTime: string; hours: number } | null {
  const cleaned = raw.trim().replace(/\s/g, "");
  if (!cleaned) return null;

  // Format: "H-H", "H:MM-H", "H-H:MM", "H:MM-H:MM"
  const match = cleaned.match(/^(\d{1,2})(?::(\d{2}))?-(\d{1,2})(?::(\d{2}))?$/);
  if (!match) return null;

  const startH = parseInt(match[1]);
  const startM = parseInt(match[2] ?? "0");
  const endH = parseInt(match[3]);
  const endM = parseInt(match[4] ?? "0");

  if (isNaN(startH) || isNaN(endH)) return null;

  // Resolve AM/PM ambiguity using restaurant context:
  // Hours 1-11 without explicit AM/PM: treat as follows:
  //   - If start < 12 and end < start → end is PM (add 12)
  //   - If start >= 5 and start <= 11 → likely AM
  //   - If start >= 1 and start <= 4 → likely PM (add 12)
  let resolvedStartH = startH;
  let resolvedEndH = endH;

  // Restaurant hours: typically 9am–11pm. Three-rule PM resolution:
  // Rule 1: start 1-4 is always PM (add 12)
  if (resolvedStartH >= 1 && resolvedStartH <= 4) resolvedStartH += 12;
  // Rule 2: if end < start (after rule 1), end is PM (add 12)
  if (resolvedEndH < resolvedStartH && resolvedEndH >= 1 && resolvedEndH <= 11) resolvedEndH += 12;
  // Rule 3: if start is 5-11 and end is 5-11 and end >= start → evening shift (5pm-10pm pattern)
  if (startH >= 5 && startH <= 11 && endH >= 5 && endH <= 11 && endH >= startH) {
    resolvedStartH = startH + 12;
    resolvedEndH = endH + 12;
  }

  const startMinutes = resolvedStartH * 60 + startM;
  const endMinutes = resolvedEndH * 60 + endM;

  if (endMinutes <= startMinutes) return null; // invalid range

  const hours = (endMinutes - startMinutes) / 60;
  if (hours <= 0 || hours > 16) return null; // sanity check

  const startTime = `${String(resolvedStartH).padStart(2, "0")}:${String(startM).padStart(2, "0")}`;
  const endTime = `${String(resolvedEndH).padStart(2, "0")}:${String(endM).padStart(2, "0")}`;

  return { startTime, endTime, hours };
}

/**
 * Parse the Sangrias weekly schedule CSV.
 * Format:
 *   Row 0: EMPLOYEE, SUNDAY, MONDAY, TUESDAY, WEDNESDAY, THURSDAY, FRIDAY, SATURDAY
 *   Row 1: (blank), 4/12/2026, 4/13/2026, ...
 *   Row 2+: NAME, cell, cell, ... where cell = "" or "9-3" or "9-3 / 5-8"
 */
export interface ParsedShift {
  employeeName: string;
  date: Date;
  dayName: string;
  startTime: string;
  endTime: string;
  hoursWorked: number;
}

export function parseSangriasTimecardCsv(csvText: string): {
  shifts: ParsedShift[];
  weekStart: Date;
  weekEnd: Date;
  errors: string[];
} {
  const lines = csvText.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 3) {
    return { shifts: [], weekStart: new Date(), weekEnd: new Date(), errors: ["CSV has too few rows"] };
  }

  const errors: string[] = [];

  // Parse header row (row 0): day names
  const headerCols = lines[0].split(",").map((c) => c.trim().toUpperCase());
  // Parse date row (row 1): actual dates
  const dateCols = lines[1].split(",").map((c) => c.trim());

  // Build date map: column index → Date
  const colDates: (Date | null)[] = dateCols.map((d) => {
    if (!d) return null;
    const parsed = new Date(d);
    return isNaN(parsed.getTime()) ? null : parsed;
  });

  // Week start = first non-null date
  const validDates = colDates.filter((d): d is Date => d !== null);
  const weekStart = validDates[0] ?? new Date();
  const weekEnd = validDates[validDates.length - 1] ?? new Date();

  const shifts: ParsedShift[] = [];

  // Process employee rows (row 2+)
  for (let rowIdx = 2; rowIdx < lines.length; rowIdx++) {
    const cols = lines[rowIdx].split(",");
    const employeeName = cols[0]?.trim();
    if (!employeeName) continue;

    // Skip rows with no shift data at all
    const hasData = cols.slice(1).some((c) => c.trim());
    if (!hasData) continue;

    // Process each day column (cols 1-7)
    for (let colIdx = 1; colIdx < Math.min(cols.length, 8); colIdx++) {
      const cellRaw = cols[colIdx]?.trim() ?? "";
      if (!cellRaw) continue;

      const shiftDate = colDates[colIdx];
      if (!shiftDate) continue;

      const dayName = headerCols[colIdx] ?? `Day${colIdx}`;

      // A cell may have multiple shifts separated by " / "
      const segments = cellRaw.split("/").map((s) => s.trim()).filter(Boolean);

      for (const seg of segments) {
        const parsed = parseTimeRange(seg);
        if (!parsed) {
          errors.push(`Could not parse "${seg}" for ${employeeName} on ${dayName}`);
          continue;
        }
        shifts.push({
          employeeName,
          date: shiftDate,
          dayName,
          startTime: parsed.startTime,
          endTime: parsed.endTime,
          hoursWorked: parsed.hours,
        });
      }
    }
  }

  return { shifts, weekStart, weekEnd, errors };
}

// ─── Excel parser ───────────────────────────────────────────────────────────────
/**
 * Parse a Sangrias weekly schedule from an Excel buffer.
 * Expects the same grid layout as the CSV: Employee col + Sunday-Saturday cols.
 */
export function parseSangriasTimecardXlsx(buffer: Buffer): ReturnType<typeof parseSangriasTimecardCsv> {
  const workbook = XLSX.read(buffer, { type: "buffer", cellDates: true });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) return { shifts: [], weekStart: new Date(), weekEnd: new Date(), errors: ["Empty workbook"] };
  const sheet = workbook.Sheets[sheetName];
  // Convert to CSV text and reuse the CSV parser
  const csvText = XLSX.utils.sheet_to_csv(sheet);
  return parseSangriasTimecardCsv(csvText);
}

// ─── Toast payroll CSV parser ─────────────────────────────────────────────────
export interface ToastPayrollRow {
  employeeName: string;
  totalHours: number;
  regularHours: number;
  overtimeHours: number;
}

/**
 * Parse a Toast payroll export CSV.
 * Toast exports vary but typically have columns like:
 *   Employee, Regular Hours, Overtime Hours, Total Hours
 * or: Name, Reg Hrs, OT Hrs, Total Hrs
 * We do a flexible header match.
 */
export function parseToastPayrollCsv(csvText: string): {
  rows: ToastPayrollRow[];
  errors: string[];
  weekLabel: string;
} {
  const lines = csvText.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return { rows: [], errors: ["File has too few rows"], weekLabel: "" };
  const errors: string[] = [];
  // Find header row (first row with "employee" or "name" in it)
  let headerIdx = 0;
  for (let i = 0; i < Math.min(lines.length, 10); i++) {
    const lower = lines[i].toLowerCase();
    if (lower.includes("employee") || lower.includes("name")) { headerIdx = i; break; }
  }
  const headers = lines[headerIdx].split(",").map((h) => h.trim().toLowerCase().replace(/[^a-z0-9\s]/g, ""));
  // Find column indices
  const findCol = (...candidates: string[]) =>
    headers.findIndex((h) => candidates.some((c) => h.includes(c)));
  const nameCol = findCol("employee", "name");
  const totalCol = findCol("total hours", "total hrs", "totalhours", "total");
  const regCol = findCol("regular hours", "reg hours", "reg hrs", "regular");
  const otCol = findCol("overtime hours", "ot hours", "ot hrs", "overtime");
  if (nameCol === -1) return { rows: [], errors: ["Could not find Employee/Name column"], weekLabel: "" };
  // Extract week label from first few lines if present
  const weekLabel = lines.slice(0, headerIdx).join(" ").replace(/,+/g, " ").trim().slice(0, 80);
  const rows: ToastPayrollRow[] = [];
  for (let i = headerIdx + 1; i < lines.length; i++) {
    const cols = lines[i].split(",");
    const rawName = cols[nameCol]?.trim().replace(/^"|"$/g, "");
    if (!rawName || rawName.toLowerCase() === "total" || rawName.toLowerCase() === "grand total") continue;
    const parseHrs = (idx: number) => {
      if (idx === -1) return 0;
      const v = parseFloat(cols[idx]?.replace(/[^0-9.]/g, "") ?? "0");
      return isNaN(v) ? 0 : v;
    };
    const totalHours = totalCol !== -1 ? parseHrs(totalCol) : parseHrs(regCol) + parseHrs(otCol);
    if (totalHours === 0 && rawName) {
      // Skip rows with no hours — likely subtotals or blank rows
      continue;
    }
    rows.push({
      employeeName: rawName,
      totalHours,
      regularHours: parseHrs(regCol),
      overtimeHours: parseHrs(otCol),
    });
  }
  if (rows.length === 0) errors.push("No employee rows with hours found");
  return { rows, errors, weekLabel };
}

// ─── Comparison logic ─────────────────────────────────────────────────────────
export interface ComparisonRow {
  employeeName: string;
  timecardHours: number | null;   // from our system (null = not in timecard)
  toastHours: number | null;      // from Toast export (null = not in Toast)
  difference: number | null;      // timecardHours - toastHours
  status: "match" | "minor" | "major" | "missing_toast" | "missing_timecard";
}

export function buildComparisonRows(
  timecardRows: { employeeName: string; totalHours: number }[],
  toastRows: ToastPayrollRow[]
): ComparisonRow[] {
  const norm = (s: string) =>
    s.toLowerCase().replace(/[^a-z\s]/g, "").replace(/\s+/g, " ").trim();
  // Build maps
  const tcMap = new Map<string, number>();
  for (const r of timecardRows) {
    const key = norm(r.employeeName);
    tcMap.set(key, (tcMap.get(key) ?? 0) + r.totalHours);
  }
  const toastMap = new Map<string, { name: string; hours: number }>();
  for (const r of toastRows) {
    toastMap.set(norm(r.employeeName), { name: r.employeeName, hours: r.totalHours });
  }
  const allNames = new Set([...Array.from(tcMap.keys()), ...Array.from(toastMap.keys())]);
  const rows: ComparisonRow[] = [];
  for (const normName of Array.from(allNames)) {
    const tcHours = tcMap.get(normName) ?? null;
    const toastEntry = toastMap.get(normName);
    const toastHours = toastEntry?.hours ?? null;
    const displayName =
      toastEntry?.name ??
      timecardRows.find((r) => norm(r.employeeName) === normName)?.employeeName ??
      normName;
    let status: ComparisonRow["status"];
    let difference: number | null = null;
    if (tcHours === null) {
      status = "missing_timecard";
    } else if (toastHours === null) {
      status = "missing_toast";
    } else {
      difference = Math.round((tcHours - toastHours) * 100) / 100;
      const absDiff = Math.abs(difference);
      if (absDiff <= 0.25) status = "match";
      else if (absDiff <= 2) status = "minor";
      else status = "major";
    }
    rows.push({ employeeName: displayName, timecardHours: tcHours, toastHours, difference, status });
  }
  // Sort: major first, then minor, then missing, then match
  const order = { major: 0, missing_toast: 1, missing_timecard: 1, minor: 2, match: 3 };
  rows.sort((a, b) => order[a.status] - order[b.status]);
  return rows;
}

// ─── Overtime calculation ─────────────────────────────────────────────────────

interface OvertimeResult {
  regularHours: number;
  overtimeHours: number; // hours > 40 in a week
  regularPay: number;
  overtimePay: number;
  totalPay: number;
}

function calculateOvertime(totalHours: number, payRate: number): OvertimeResult {
  const OT_THRESHOLD = 40;
  const OT_MULTIPLIER = 1.5;
  const regularHours = Math.min(totalHours, OT_THRESHOLD);
  const overtimeHours = Math.max(0, totalHours - OT_THRESHOLD);
  const regularPay = regularHours * payRate;
  const overtimePay = overtimeHours * payRate * OT_MULTIPLIER;
  return {
    regularHours,
    overtimeHours,
    regularPay,
    overtimePay,
    totalPay: regularPay + overtimePay,
  };
}

// ─── Router ───────────────────────────────────────────────────────────────────

export const timecardRouter = router({
  // ── Employees ──────────────────────────────────────────────────────────────
  employees: router({
    list: protectedProcedure
      .input(z.object({ restaurantSlug: z.string() }))
      .query(async ({ input }) => {
        const db = await requireDb();
        const emps = await db
          .select()
          .from(employees)
          .where(
            and(
              eq(employees.restaurantSlug, input.restaurantSlug),
              eq(employees.isActive, true)
            )
          )
          .orderBy(asc(employees.firstName), asc(employees.lastName));
        return emps;
      }),
  }),

  // ── Employee Roles ─────────────────────────────────────────────────────────
  roles: router({
    list: protectedProcedure
      .input(z.object({ restaurantSlug: z.string(), employeeId: z.number().optional() }))
      .query(async ({ input }) => {
        const db = await requireDb();
        const conditions = [eq(employeeRoles.restaurantSlug, input.restaurantSlug)];
        if (input.employeeId) conditions.push(eq(employeeRoles.employeeId, input.employeeId));
        return db
          .select()
          .from(employeeRoles)
          .where(and(...conditions))
          .orderBy(asc(employeeRoles.roleName));
      }),

    upsert: managerProcedure
      .input(
        z.object({
          id: z.number().optional(),
          employeeId: z.number(),
          restaurantSlug: z.string(),
          roleName: z.string().min(1).max(80),
          payRate: z.number().min(0),
          isDefault: z.boolean().optional().default(false),
        })
      )
      .mutation(async ({ input }) => {
        const db = await requireDb();
        if (input.id) {
          await db
            .update(employeeRoles)
            .set({
              roleName: input.roleName,
              payRate: input.payRate.toFixed(2),
              isDefault: input.isDefault,
            })
            .where(eq(employeeRoles.id, input.id));
          return { id: input.id };
        } else {
          // If setting as default, unset others
          if (input.isDefault) {
            await db
              .update(employeeRoles)
              .set({ isDefault: false })
              .where(
                and(
                  eq(employeeRoles.employeeId, input.employeeId),
                  eq(employeeRoles.restaurantSlug, input.restaurantSlug)
                )
              );
          }
          const [result] = await db.insert(employeeRoles).values({
            employeeId: input.employeeId,
            restaurantSlug: input.restaurantSlug,
            roleName: input.roleName,
            payRate: input.payRate.toFixed(2),
            isDefault: input.isDefault,
          });
          return { id: (result as any).insertId };
        }
      }),

    delete: managerProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        const db = await requireDb();
        await db.update(employeeRoles).set({ isActive: false }).where(eq(employeeRoles.id, input.id));
        return { success: true };
      }),
  }),

  // ── Timecard Entries ───────────────────────────────────────────────────────
  entries: router({
    list: protectedProcedure
      .input(
        z.object({
          restaurantSlug: z.string(),
          weekStartDate: z.string().optional(), // ISO date string
          employeeId: z.number().optional(),
          importBatchId: z.string().optional(),
        })
      )
      .query(async ({ input }) => {
        const db = await requireDb();
        const conditions = [eq(timecardEntries.restaurantSlug, input.restaurantSlug)];
        if (input.weekStartDate) {
          const weekStart = new Date(input.weekStartDate);
          const weekEnd = new Date(weekStart);
          weekEnd.setDate(weekEnd.getDate() + 7);
          conditions.push(gte(timecardEntries.weekStartDate, weekStart));
          conditions.push(lte(timecardEntries.weekStartDate, weekEnd));
        }
        if (input.employeeId) conditions.push(eq(timecardEntries.employeeId, input.employeeId));
        if (input.importBatchId) conditions.push(eq(timecardEntries.importBatchId, input.importBatchId));

        const entries = await db
          .select({
            entry: timecardEntries,
            employeeFirstName: employees.firstName,
            employeeLastName: employees.lastName,
            roleName: employeeRoles.roleName,
          })
          .from(timecardEntries)
          .leftJoin(employees, eq(timecardEntries.employeeId, employees.id))
          .leftJoin(employeeRoles, eq(timecardEntries.employeeRoleId, employeeRoles.id))
          .where(and(...conditions))
          .orderBy(asc(timecardEntries.shiftDate), asc(employees.firstName));

        return entries.map((r) => ({
          ...r.entry,
          employeeName: `${r.employeeFirstName ?? ""} ${r.employeeLastName ?? ""}`.trim(),
          roleName: r.roleName ?? null,
        }));
      }),

    create: managerProcedure
      .input(
        z.object({
          employeeId: z.number(),
          employeeRoleId: z.number().optional(),
          restaurantSlug: z.string(),
          shiftDate: z.string(),
          startTime: z.string(),
          endTime: z.string(),
          payRate: z.number().min(0).default(0),
          notes: z.string().optional(),
        })
      )
      .mutation(async ({ input }) => {
        const db = await requireDb();
        const shiftDate = new Date(input.shiftDate);
        const weekStart = new Date(shiftDate);
        weekStart.setDate(weekStart.getDate() - weekStart.getDay()); // Sunday

        // Calculate hours
        const [sh, sm] = input.startTime.split(":").map(Number);
        const [eh, em] = input.endTime.split(":").map(Number);
        const hoursWorked = (eh * 60 + em - (sh * 60 + sm)) / 60;
        const totalPay = hoursWorked * input.payRate;

        const [result] = await db.insert(timecardEntries).values({
          employeeId: input.employeeId,
          employeeRoleId: input.employeeRoleId ?? null,
          restaurantSlug: input.restaurantSlug,
          shiftDate,
          startTime: input.startTime,
          endTime: input.endTime,
          hoursWorked: hoursWorked.toFixed(2),
          payRate: input.payRate.toFixed(2),
          totalPay: totalPay.toFixed(2),
          weekStartDate: weekStart,
          entryMethod: "manual",
          notes: input.notes,
        });
        return { id: (result as any).insertId };
      }),

    delete: managerProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        const db = await requireDb();
        await db.delete(timecardEntries).where(eq(timecardEntries.id, input.id));
        return { success: true };
      }),
  }),

  // ── CSV Import ─────────────────────────────────────────────────────────────
  importCsv: managerProcedure
    .input(
      z.object({
        restaurantSlug: z.string(),
        csvText: z.string(),
        fileName: z.string(),
        importedByName: z.string().optional(),
        defaultPayRate: z.number().min(0).default(0),
      })
    )
    .mutation(async ({ input }) => {
      const db = await requireDb();
      const { shifts, weekStart, weekEnd, errors } = parseSangriasTimecardCsv(input.csvText);

      if (!shifts.length) {
        return {
          success: false,
          errors: errors.length ? errors : ["No shifts found in CSV"],
          totalShifts: 0,
          totalEmployees: 0,
          batchId: null,
        };
      }

      // Load all employees for this restaurant for name matching
      const allEmployees = await db
        .select()
        .from(employees)
        .where(eq(employees.restaurantSlug, input.restaurantSlug));

      // Load all employee roles
      const allRoles = await db
        .select()
        .from(employeeRoles)
        .where(eq(employeeRoles.restaurantSlug, input.restaurantSlug));

      // Normalise name for matching
      const normName = (s: string) =>
        s.toLowerCase().replace(/[^a-z\s]/g, "").replace(/\s+/g, " ").trim();

      // Match employee name to DB record
      const findEmployee = (rawName: string) => {
        const norm = normName(rawName);
        // Exact first name match
        let match = allEmployees.find(
          (e) => normName(e.firstName) === norm || normName(`${e.firstName} ${e.lastName}`) === norm
        );
        if (!match) {
          // Partial first name match
          match = allEmployees.find((e) => normName(e.firstName).startsWith(norm.split(" ")[0]));
        }
        return match ?? null;
      };

      const batchId = randomUUID();
      const weekStartDate = weekStart;

      let totalShifts = 0;
      const employeeIds = new Set<number>();
      const importErrors = [...errors];

      // Group shifts by employee to detect newly created employees
      const newEmployees = new Map<string, number>(); // rawName → employeeId

      for (const shift of shifts) {
        let emp = findEmployee(shift.employeeName);

        // Auto-create employee if not found
        if (!emp) {
          if (newEmployees.has(normName(shift.employeeName))) {
            const existingId = newEmployees.get(normName(shift.employeeName))!;
            emp = allEmployees.find((e) => e.id === existingId) ?? null;
          }
          if (!emp) {
            const nameParts = shift.employeeName.trim().split(/\s+/);
            const firstName = nameParts[0] ?? shift.employeeName;
            const lastName = nameParts.slice(1).join(" ") || "";
            const [insertResult] = await db.insert(employees).values({
              restaurantSlug: input.restaurantSlug,
              firstName,
              lastName,
              hireDate: new Date(),
              role: "Staff",
              isActive: true,
            });
            const newId = (insertResult as any).insertId;
            newEmployees.set(normName(shift.employeeName), newId);
            // Refresh allEmployees
            const [newEmp] = await db.select().from(employees).where(eq(employees.id, newId));
            if (newEmp) allEmployees.push(newEmp);
            emp = newEmp ?? null;
            importErrors.push(`Auto-created employee: ${shift.employeeName}`);
          }
        }

        if (!emp) {
          importErrors.push(`Could not create employee: ${shift.employeeName}`);
          continue;
        }

        employeeIds.add(emp.id);

        // Find default role for this employee
        const defaultRole = allRoles.find(
          (r) => r.employeeId === emp!.id && r.isDefault && r.isActive
        );
        const payRate = defaultRole ? parseFloat(defaultRole.payRate) : input.defaultPayRate;
        const totalPay = shift.hoursWorked * payRate;

        // Compute week start (Sunday)
        const ws = new Date(shift.date);
        ws.setDate(ws.getDate() - ws.getDay());

        await db.insert(timecardEntries).values({
          employeeId: emp.id,
          employeeRoleId: defaultRole?.id ?? null,
          restaurantSlug: input.restaurantSlug,
          shiftDate: shift.date,
          startTime: shift.startTime,
          endTime: shift.endTime,
          hoursWorked: shift.hoursWorked.toFixed(2),
          payRate: payRate.toFixed(2),
          totalPay: totalPay.toFixed(2),
          weekStartDate: ws,
          entryMethod: "csv_import",
          importBatchId: batchId,
          notes: `Imported from ${input.fileName}`,
        });
        totalShifts++;
      }

      // Save import audit record
      const totalHours = shifts.reduce((sum, s) => sum + s.hoursWorked, 0);
      await db.insert(timecardImports).values({
        restaurantSlug: input.restaurantSlug,
        fileName: input.fileName,
        weekStartDate: weekStartDate,
        weekEndDate: weekEnd,
        totalEmployees: employeeIds.size,
        totalShifts,
        totalHours: totalHours.toFixed(2),
        importedByName: input.importedByName ?? "Unknown",
        batchId,
      });

      return {
        success: true,
        batchId,
        totalShifts,
        totalEmployees: employeeIds.size,
        totalHours,
        weekStart: weekStartDate.toISOString(),
        weekEnd: weekEnd.toISOString(),
        errors: importErrors,
      };
    }),
  // ── Import Excel ────────────────────────────────────────────────────────────────────
  importXlsx: managerProcedure
    .input(
      z.object({
        restaurantSlug: z.string(),
        base64Data: z.string(),
        fileName: z.string(),
        importedByName: z.string().optional(),
        defaultPayRate: z.number().min(0).default(0),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const buffer = Buffer.from(input.base64Data, "base64");
      const { shifts, weekStart, weekEnd, errors } = parseSangriasTimecardXlsx(buffer);
      if (!shifts.length) {
        return {
          success: false,
          errors: errors.length ? errors : ["No shifts found in Excel file"],
          totalShifts: 0,
          totalEmployees: 0,
          batchId: null,
        };
      }
      // Reuse the CSV import logic by converting to CSV text and calling importCsv internally
      // We already have the parsed shifts, so we insert them directly
      const db = await requireDb();
      const allEmployees = await db
        .select()
        .from(employees)
        .where(eq(employees.restaurantSlug, input.restaurantSlug));
      const allRoles = await db
        .select()
        .from(employeeRoles)
        .where(eq(employeeRoles.restaurantSlug, input.restaurantSlug));
      const normName = (s: string) =>
        s.toLowerCase().replace(/[^a-z\s]/g, "").replace(/\s+/g, " ").trim();
      const findEmployee = (rawName: string) => {
        const norm = normName(rawName);
        return (
          allEmployees.find(
            (e) => normName(e.firstName) === norm || normName(`${e.firstName} ${e.lastName}`) === norm
          ) ??
          allEmployees.find((e) => normName(e.firstName).startsWith(norm.split(" ")[0])) ??
          null
        );
      };
      const batchId = randomUUID();
      let totalShifts = 0;
      const employeeIds = new Set<number>();
      const importErrors = [...errors];
      const newEmployees = new Map<string, number>();
      for (const shift of shifts) {
        let emp = findEmployee(shift.employeeName);
        if (!emp) {
          if (newEmployees.has(normName(shift.employeeName))) {
            const existingId = newEmployees.get(normName(shift.employeeName))!;
            emp = allEmployees.find((e) => e.id === existingId) ?? null;
          }
          if (!emp) {
            const nameParts = shift.employeeName.trim().split(/\s+/);
            const [insertResult] = await db.insert(employees).values({
              restaurantSlug: input.restaurantSlug,
              firstName: nameParts[0] ?? shift.employeeName,
              lastName: nameParts.slice(1).join(" ") || "",
              hireDate: new Date(),
              role: "Staff",
              isActive: true,
            });
            const newId = (insertResult as any).insertId;
            newEmployees.set(normName(shift.employeeName), newId);
            const [newEmp] = await db.select().from(employees).where(eq(employees.id, newId));
            if (newEmp) allEmployees.push(newEmp);
            emp = newEmp ?? null;
            importErrors.push(`Auto-created employee: ${shift.employeeName}`);
          }
        }
        if (!emp) { importErrors.push(`Could not create employee: ${shift.employeeName}`); continue; }
        employeeIds.add(emp.id);
        const defaultRole = allRoles.find((r) => r.employeeId === emp!.id && r.isDefault && r.isActive);
        const payRate = defaultRole ? parseFloat(defaultRole.payRate) : input.defaultPayRate;
        const ws = new Date(shift.date);
        ws.setDate(ws.getDate() - ws.getDay());
        await db.insert(timecardEntries).values({
          employeeId: emp.id,
          employeeRoleId: defaultRole?.id ?? null,
          restaurantSlug: input.restaurantSlug,
          shiftDate: shift.date,
          startTime: shift.startTime,
          endTime: shift.endTime,
          hoursWorked: shift.hoursWorked.toFixed(2),
          payRate: payRate.toFixed(2),
          totalPay: (shift.hoursWorked * payRate).toFixed(2),
          weekStartDate: ws,
          entryMethod: "csv_import",
          importBatchId: batchId,
          notes: `Imported from ${input.fileName}`,
        });
        totalShifts++;
      }
      const totalHours = shifts.reduce((sum, s) => sum + s.hoursWorked, 0);
      await db.insert(timecardImports).values({
        restaurantSlug: input.restaurantSlug,
        fileName: input.fileName,
        weekStartDate: weekStart,
        weekEndDate: weekEnd,
        totalEmployees: employeeIds.size,
        totalShifts,
        totalHours: totalHours.toFixed(2),
        importedByName: input.importedByName ?? "Unknown",
        batchId,
      });
      return { success: true, batchId, totalShifts, totalEmployees: employeeIds.size, totalHours, weekStart: weekStart.toISOString(), weekEnd: weekEnd.toISOString(), errors: importErrors };
    }),

  // ── Extract Photo (AI vision) ────────────────────────────────────────────────────────────────────
  /**
   * Upload a photo of a handwritten timecard and use LLM vision to extract shifts.
   * Returns a preview payload (same shape as importCsv result) for the user to review.
   */
  extractPhoto: managerProcedure
    .input(
      z.object({
        base64Data: z.string(),
        contentType: z.enum(["image/jpeg", "image/png", "image/jpg", "image/webp"]),
        fileName: z.string(),
        weekStartDate: z.string().optional(), // ISO date string; if omitted, AI infers
      })
    )
    .mutation(async ({ input }) => {
      // Upload image to storage
      const buffer = Buffer.from(input.base64Data, "base64");
      const key = `timecards/photos/${Date.now()}-${input.fileName}`;
      const { url: storageUrl } = await storagePut(key, buffer, input.contentType);
      // Build absolute URL for LLM vision
      const imageDataUrl = `data:${input.contentType};base64,${input.base64Data}`;
      const llmResponse = await invokeLLM({
        messages: [
          {
            role: "system",
            content:
              "You are an expert at reading handwritten restaurant timecard schedules. " +
              "Extract all employee shifts from the provided image. " +
              "Role abbreviations: S=Server, B=Bartender, H=Host, FS=Floor Server, BUS=Busser, BAR=Bartender. " +
              "Times are in 12-hour format without AM/PM. Shifts before 5 are typically AM (9-3 = 9am-3pm). " +
              "Shifts 5 and above are typically PM (5-10 = 5pm-10pm). " +
              "Split shifts in a cell are separated by / (e.g. 9-3 / 5-10). " +
              "Return ONLY valid JSON matching the schema.",
          },
          {
            role: "user",
            content: [
              {
                type: "image_url",
                image_url: { url: imageDataUrl, detail: "high" },
              },
              {
                type: "text",
                text: "Extract all employee shifts from this handwritten timecard. Return JSON.",
              },
            ],
          },
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "timecard_extraction",
            strict: true,
            schema: {
              type: "object",
              properties: {
                weekStartDate: { type: "string", description: "ISO date of the week start (Sunday), e.g. 2026-04-12. Infer from dates visible in the image or use today if unclear." },
                weekEndDate: { type: "string", description: "ISO date of the week end (Saturday)" },
                confidence: { type: "string", enum: ["high", "medium", "low"], description: "Overall confidence in the extraction" },
                notes: { type: "string", description: "Any observations about image quality or ambiguous entries" },
                employees: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      name: { type: "string" },
                      shifts: {
                        type: "array",
                        items: {
                          type: "object",
                          properties: {
                            dayOfWeek: { type: "string", enum: ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"] },
                            startTime: { type: "string", description: "24-hour HH:MM format" },
                            endTime: { type: "string", description: "24-hour HH:MM format" },
                            hoursWorked: { type: "number" },
                            role: { type: "string", description: "Role name if visible, empty string if not" },
                          },
                          required: ["dayOfWeek", "startTime", "endTime", "hoursWorked", "role"],
                          additionalProperties: false,
                        },
                      },
                    },
                    required: ["name", "shifts"],
                    additionalProperties: false,
                  },
                },
              },
              required: ["weekStartDate", "weekEndDate", "confidence", "notes", "employees"],
              additionalProperties: false,
            },
          },
        },
      });
      const raw = (llmResponse.choices?.[0]?.message?.content as string | null) ?? "{}"
      let parsed: any;
      try { parsed = JSON.parse(raw); } catch { return { success: false, error: "LLM returned invalid JSON", preview: null }; }
      // Flatten into preview rows
      const previewRows: Array<{
        employeeName: string;
        dayOfWeek: string;
        shiftDate: string;
        startTime: string;
        endTime: string;
        hoursWorked: number;
        role: string;
      }> = [];
      const weekStart = input.weekStartDate ? new Date(input.weekStartDate) : new Date(parsed.weekStartDate ?? new Date().toISOString());
      const DAY_OFFSETS: Record<string, number> = { SUNDAY: 0, MONDAY: 1, TUESDAY: 2, WEDNESDAY: 3, THURSDAY: 4, FRIDAY: 5, SATURDAY: 6 };
      for (const emp of (parsed.employees ?? [])) {
        for (const shift of (emp.shifts ?? [])) {
          const offset = DAY_OFFSETS[shift.dayOfWeek] ?? 0;
          const shiftDate = new Date(weekStart);
          shiftDate.setDate(shiftDate.getDate() + offset);
          previewRows.push({
            employeeName: emp.name,
            dayOfWeek: shift.dayOfWeek,
            shiftDate: shiftDate.toISOString().split("T")[0],
            startTime: shift.startTime,
            endTime: shift.endTime,
            hoursWorked: shift.hoursWorked,
            role: shift.role || "",
          });
        }
      }
      return {
        success: true,
        storageUrl,
        weekStart: parsed.weekStartDate,
        weekEnd: parsed.weekEndDate,
        confidence: parsed.confidence,
        notes: parsed.notes,
        previewRows,
        totalEmployees: parsed.employees?.length ?? 0,
        totalShifts: previewRows.length,
      };
    }),

  // ── Confirm Photo Import ──────────────────────────────────────────────────────────────────────────────
  confirmPhotoImport: managerProcedure
    .input(
      z.object({
        restaurantSlug: z.string(),
        fileName: z.string(),
        importedByName: z.string().optional(),
        defaultPayRate: z.number().min(0).default(0),
        weekStart: z.string(),
        weekEnd: z.string(),
        rows: z.array(
          z.object({
            employeeName: z.string(),
            dayOfWeek: z.string(),
            shiftDate: z.string(),
            startTime: z.string(),
            endTime: z.string(),
            hoursWorked: z.number(),
            role: z.string(),
          })
        ),
      })
    )
    .mutation(async ({ input }) => {
      const db = await requireDb();
      const allEmployees = await db.select().from(employees).where(eq(employees.restaurantSlug, input.restaurantSlug));
      const allRoles = await db.select().from(employeeRoles).where(eq(employeeRoles.restaurantSlug, input.restaurantSlug));
      const normName = (s: string) => s.toLowerCase().replace(/[^a-z\s]/g, "").replace(/\s+/g, " ").trim();
      const findEmployee = (rawName: string) => {
        const norm = normName(rawName);
        return (
          allEmployees.find((e) => normName(e.firstName) === norm || normName(`${e.firstName} ${e.lastName}`) === norm) ??
          allEmployees.find((e) => normName(e.firstName).startsWith(norm.split(" ")[0])) ?? null
        );
      };
      const batchId = randomUUID();
      let totalShifts = 0;
      const employeeIds = new Set<number>();
      const importErrors: string[] = [];
      const newEmployees = new Map<string, number>();
      for (const row of input.rows) {
        let emp = findEmployee(row.employeeName);
        if (!emp) {
          if (newEmployees.has(normName(row.employeeName))) {
            emp = allEmployees.find((e) => e.id === newEmployees.get(normName(row.employeeName))!) ?? null;
          }
          if (!emp) {
            const parts = row.employeeName.trim().split(/\s+/);
            const [res] = await db.insert(employees).values({
              restaurantSlug: input.restaurantSlug,
              firstName: parts[0] ?? row.employeeName,
              lastName: parts.slice(1).join(" ") || "",
              hireDate: new Date(),
              role: row.role || "Staff",
              isActive: true,
            });
            const newId = (res as any).insertId;
            newEmployees.set(normName(row.employeeName), newId);
            const [newEmp] = await db.select().from(employees).where(eq(employees.id, newId));
            if (newEmp) allEmployees.push(newEmp);
            emp = newEmp ?? null;
            importErrors.push(`Auto-created employee: ${row.employeeName}`);
          }
        }
        if (!emp) { importErrors.push(`Could not create: ${row.employeeName}`); continue; }
        employeeIds.add(emp.id);
        const defaultRole = allRoles.find((r) => r.employeeId === emp!.id && r.isDefault && r.isActive);
        const payRate = defaultRole ? parseFloat(defaultRole.payRate) : input.defaultPayRate;
        const ws = new Date(row.shiftDate);
        ws.setDate(ws.getDate() - ws.getDay());
        await db.insert(timecardEntries).values({
          employeeId: emp.id,
          employeeRoleId: defaultRole?.id ?? null,
          restaurantSlug: input.restaurantSlug,
          shiftDate: new Date(row.shiftDate),
          startTime: row.startTime,
          endTime: row.endTime,
          hoursWorked: row.hoursWorked.toFixed(2),
          payRate: payRate.toFixed(2),
          totalPay: (row.hoursWorked * payRate).toFixed(2),
          weekStartDate: ws,
          entryMethod: "manual",
          importBatchId: batchId,
          notes: `Photo import from ${input.fileName}`,
        });
        totalShifts++;
      }
      const totalHours = input.rows.reduce((s, r) => s + r.hoursWorked, 0);
      await db.insert(timecardImports).values({
        restaurantSlug: input.restaurantSlug,
        fileName: input.fileName,
        weekStartDate: new Date(input.weekStart),
        weekEndDate: new Date(input.weekEnd),
        totalEmployees: employeeIds.size,
        totalShifts,
        totalHours: totalHours.toFixed(2),
        importedByName: input.importedByName ?? "Unknown",
        batchId,
      });
      return { success: true, batchId, totalShifts, totalEmployees: employeeIds.size, totalHours, errors: importErrors };
    }),

  // ── Toast Comparison ───────────────────────────────────────────────────────────────────────────────────
  compareToast: managerProcedure
    .input(
      z.object({
        restaurantSlug: z.string(),
        weekStartDate: z.string(),     // ISO date string
        toastCsvText: z.string(),       // raw Toast payroll CSV text
      })
    )
    .mutation(async ({ input }) => {
      const db = await requireDb();
      // Parse Toast CSV
      const { rows: toastRows, errors: toastErrors, weekLabel } = parseToastPayrollCsv(input.toastCsvText);
      // Load timecard entries for the week
      const weekStart = new Date(input.weekStartDate);
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekEnd.getDate() + 6);
      const entries = await db
        .select({
          employeeId: timecardEntries.employeeId,
          hoursWorked: timecardEntries.hoursWorked,
        })
        .from(timecardEntries)
        .where(
          and(
            eq(timecardEntries.restaurantSlug, input.restaurantSlug),
            gte(timecardEntries.shiftDate, weekStart),
            lte(timecardEntries.shiftDate, weekEnd)
          )
        );
      // Get employee names
      const empIds = Array.from(new Set(entries.map((e) => e.employeeId)));
      const empRecords = empIds.length
        ? await db.select().from(employees).where(sql`${employees.id} IN (${sql.join(empIds.map((id) => sql`${id}`), sql`, `)})`)
        : [];
      const empMap = new Map(empRecords.map((e) => [e.id, `${e.firstName} ${e.lastName}`.trim()]));
      // Aggregate timecard hours by employee
      const tcAgg = new Map<number, number>();
      for (const e of entries) {
        tcAgg.set(e.employeeId, (tcAgg.get(e.employeeId) ?? 0) + parseFloat(e.hoursWorked));
      }
      const timecardRows = Array.from(tcAgg.entries()).map(([id, totalHours]) => ({
        employeeName: empMap.get(id) ?? `Employee ${id}`,
        totalHours,
      }));
      const comparisonRows = buildComparisonRows(timecardRows, toastRows);
      // Summary stats
      const majorCount = comparisonRows.filter((r) => r.status === "major").length;
      const minorCount = comparisonRows.filter((r) => r.status === "minor").length;
      const missingToast = comparisonRows.filter((r) => r.status === "missing_toast").length;
      const missingTimecard = comparisonRows.filter((r) => r.status === "missing_timecard").length;
      const totalDiff = comparisonRows
        .filter((r) => r.difference !== null)
        .reduce((sum, r) => sum + Math.abs(r.difference!), 0);
      return {
        success: true,
        weekLabel,
        toastErrors,
        rows: comparisonRows,
        summary: {
          totalEmployees: comparisonRows.length,
          majorDiscrepancies: majorCount,
          minorDiscrepancies: minorCount,
          missingInToast: missingToast,
          missingInTimecard: missingTimecard,
          totalHoursDifference: Math.round(totalDiff * 100) / 100,
        },
      };
    }),

  // ── Summary ──────────────────────────────────────────────────────────────────────────────────
  summary: router({
    byWeek: protectedProcedure
      .input(
        z.object({
          restaurantSlug: z.string(),
          weekStartDate: z.string(),
        })
      )
      .query(async ({ input }) => {
        const db = await requireDb();
        const weekStart = new Date(input.weekStartDate);
        const weekEnd = new Date(weekStart);
        weekEnd.setDate(weekEnd.getDate() + 7);

        const entries = await db
          .select({
            entry: timecardEntries,
            firstName: employees.firstName,
            lastName: employees.lastName,
            roleName: employeeRoles.roleName,
          })
          .from(timecardEntries)
          .leftJoin(employees, eq(timecardEntries.employeeId, employees.id))
          .leftJoin(employeeRoles, eq(timecardEntries.employeeRoleId, employeeRoles.id))
          .where(
            and(
              eq(timecardEntries.restaurantSlug, input.restaurantSlug),
              gte(timecardEntries.weekStartDate, weekStart),
              lte(timecardEntries.weekStartDate, weekEnd)
            )
          );

        // Group by employee
        const byEmployee = new Map<
          number,
          {
            employeeId: number;
            employeeName: string;
            byRole: Map<string, { hours: number; pay: number; shifts: number }>;
            totalHours: number;
            totalPay: number;
          }
        >();

        for (const row of entries) {
          const empId = row.entry.employeeId;
          const empName = `${row.firstName ?? ""} ${row.lastName ?? ""}`.trim();
          const roleName = row.roleName ?? "Unassigned";
          const hours = parseFloat(String(row.entry.hoursWorked));
          const payRate = parseFloat(String(row.entry.payRate));

          if (!byEmployee.has(empId)) {
            byEmployee.set(empId, {
              employeeId: empId,
              employeeName: empName,
              byRole: new Map(),
              totalHours: 0,
              totalPay: 0,
            });
          }

          const empData = byEmployee.get(empId)!;
          empData.totalHours += hours;

          if (!empData.byRole.has(roleName)) {
            empData.byRole.set(roleName, { hours: 0, pay: 0, shifts: 0 });
          }
          const roleData = empData.byRole.get(roleName)!;
          roleData.hours += hours;
          roleData.shifts += 1;
        }

        // Apply overtime per employee (weekly)
        const summaries = Array.from(byEmployee.values()).map((emp) => {
          const avgPayRate =
            emp.totalHours > 0
              ? Array.from(emp.byRole.values()).reduce((sum, r) => sum + r.pay, 0) / emp.totalHours
              : 0;

          // Recalculate pay per role with actual pay rates from entries
          let totalPay = 0;
          const roleBreakdown: Array<{ roleName: string; hours: number; pay: number; shifts: number }> = [];

          for (const [roleName, roleData] of Array.from(emp.byRole.entries())) {
            // Get pay rate for this role from entries
            const roleEntries = entries.filter(
              (r) =>
                r.entry.employeeId === emp.employeeId &&
                (r.roleName ?? "Unassigned") === roleName
            );
            const rolePayRate =
              roleEntries.length > 0
                ? parseFloat(String(roleEntries[0].entry.payRate))
                : 0;
            const rolePay = roleData.hours * rolePayRate;
            roleData.pay = rolePay;
            totalPay += rolePay;
            roleBreakdown.push({ roleName, hours: roleData.hours, pay: rolePay, shifts: roleData.shifts });
          }

          const ot = calculateOvertime(emp.totalHours, totalPay / Math.max(emp.totalHours, 1));

          return {
            employeeId: emp.employeeId,
            employeeName: emp.employeeName,
            totalHours: Math.round(emp.totalHours * 100) / 100,
            regularHours: Math.round(ot.regularHours * 100) / 100,
            overtimeHours: Math.round(ot.overtimeHours * 100) / 100,
            totalPay: Math.round(totalPay * 100) / 100,
            byRole: roleBreakdown,
          };
        });

        summaries.sort((a, b) => a.employeeName.localeCompare(b.employeeName));

        const totals = summaries.reduce(
          (acc, s) => ({
            totalHours: acc.totalHours + s.totalHours,
            totalPay: acc.totalPay + s.totalPay,
            overtimeHours: acc.overtimeHours + s.overtimeHours,
          }),
          { totalHours: 0, totalPay: 0, overtimeHours: 0 }
        );

        return { summaries, totals, weekStart: weekStart.toISOString(), weekEnd: weekEnd.toISOString() };
      }),
  }),

  // ── Import History ─────────────────────────────────────────────────────────
  imports: router({
    list: protectedProcedure
      .input(z.object({ restaurantSlug: z.string() }))
      .query(async ({ input }) => {
        const db = await requireDb();
        return db
          .select()
          .from(timecardImports)
          .where(eq(timecardImports.restaurantSlug, input.restaurantSlug))
          .orderBy(desc(timecardImports.createdAt))
          .limit(20);
      }),
  }),
});
