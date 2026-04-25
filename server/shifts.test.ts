import { describe, it, expect } from "vitest";

// Test CSV parsing logic (mirrors client-side parsing in ShiftSchedulePage)
function parseCSV(text: string): Record<string, string>[] {
  const lines = text.split("\n").filter(l => l.trim());
  if (lines.length < 2) return [];
  const headers = lines[0].split(",").map(h => h.trim().toLowerCase());
  return lines.slice(1).map(line => {
    const vals = line.split(",").map(v => v.trim());
    const obj: Record<string, string> = {};
    headers.forEach((h, i) => { obj[h] = vals[i] || ""; });
    return obj;
  });
}

function extractShiftFromRow(row: Record<string, string>) {
  const date = row["date"] || row["shift_date"] || row["shiftdate"] || "";
  const start = row["start"] || row["start_time"] || row["starttime"] || row["from"] || "";
  const end = row["end"] || row["end_time"] || row["endtime"] || row["to"] || "";
  const role = row["role"] || row["position"] || row["role_needed"] || "Server";
  const positions = parseInt(row["positions"] || row["positions_needed"] || row["count"] || "1");
  const notes = row["notes"] || "";
  return { date, start, end, role, positions: positions || 1, notes, valid: !!(date && start && end) };
}

describe("Shift Schedule CSV Parsing", () => {
  it("parses standard CSV with date,start,end,role columns", () => {
    const csv = `date,start,end,role,positions
2026-04-28,09:00,15:00,Server,2
2026-04-28,15:00,22:00,Bartender,1
2026-04-29,10:00,18:00,Cook,3`;
    const rows = parseCSV(csv);
    expect(rows).toHaveLength(3);
    const shift1 = extractShiftFromRow(rows[0]);
    expect(shift1.date).toBe("2026-04-28");
    expect(shift1.start).toBe("09:00");
    expect(shift1.end).toBe("15:00");
    expect(shift1.role).toBe("Server");
    expect(shift1.positions).toBe(2);
    expect(shift1.valid).toBe(true);
  });

  it("handles alternate column names (shift_date, start_time, end_time, position)", () => {
    const csv = `shift_date,start_time,end_time,position,count
2026-05-01,08:00,16:00,Host,1`;
    const rows = parseCSV(csv);
    expect(rows).toHaveLength(1);
    const shift = extractShiftFromRow(rows[0]);
    expect(shift.date).toBe("2026-05-01");
    expect(shift.start).toBe("08:00");
    expect(shift.end).toBe("16:00");
    expect(shift.role).toBe("Host");
    expect(shift.positions).toBe(1);
    expect(shift.valid).toBe(true);
  });

  it("defaults role to Server when not provided", () => {
    const csv = `date,start,end
2026-05-01,09:00,17:00`;
    const rows = parseCSV(csv);
    const shift = extractShiftFromRow(rows[0]);
    expect(shift.role).toBe("Server");
    expect(shift.positions).toBe(1);
    expect(shift.valid).toBe(true);
  });

  it("marks rows invalid when required fields are missing", () => {
    const csv = `date,start,end
2026-05-01,,17:00
,09:00,17:00
2026-05-01,09:00,`;
    const rows = parseCSV(csv);
    expect(rows).toHaveLength(3);
    expect(extractShiftFromRow(rows[0]).valid).toBe(false); // missing start
    expect(extractShiftFromRow(rows[1]).valid).toBe(false); // missing date
    expect(extractShiftFromRow(rows[2]).valid).toBe(false); // missing end
  });

  it("returns empty array for header-only CSV", () => {
    const csv = `date,start,end,role`;
    const rows = parseCSV(csv);
    expect(rows).toHaveLength(0);
  });

  it("handles notes column", () => {
    const csv = `date,start,end,role,notes
2026-05-01,09:00,17:00,Server,Training shift`;
    const rows = parseCSV(csv);
    const shift = extractShiftFromRow(rows[0]);
    expect(shift.notes).toBe("Training shift");
  });

  it("handles whitespace in CSV values", () => {
    const csv = `date , start , end , role
 2026-05-01 , 09:00 , 17:00 , Cook `;
    const rows = parseCSV(csv);
    const shift = extractShiftFromRow(rows[0]);
    expect(shift.date).toBe("2026-05-01");
    expect(shift.start).toBe("09:00");
    expect(shift.end).toBe("17:00");
    expect(shift.role).toBe("Cook");
  });
});

describe("Availability Conflict Detection", () => {
  function isAvailable(
    empAvailability: { dayOfWeek: number; startTime: string; endTime: string; isAvailable: boolean }[] | null,
    shiftDayOfWeek: number,
    shiftStart: string,
    shiftEnd: string
  ): boolean {
    if (!empAvailability) return true; // No availability set = assume available
    const dayAvail = empAvailability.find(a => a.dayOfWeek === shiftDayOfWeek);
    if (!dayAvail) return true;
    if (!dayAvail.isAvailable) return false;
    return shiftStart >= dayAvail.startTime && shiftEnd <= dayAvail.endTime;
  }

  it("returns true when no availability is set", () => {
    expect(isAvailable(null, 1, "09:00", "17:00")).toBe(true);
  });

  it("returns true when day has no availability entry", () => {
    const avail = [{ dayOfWeek: 0, startTime: "09:00", endTime: "17:00", isAvailable: true }];
    expect(isAvailable(avail, 1, "09:00", "17:00")).toBe(true); // Monday not set
  });

  it("returns false when day is marked unavailable", () => {
    const avail = [{ dayOfWeek: 1, startTime: "09:00", endTime: "17:00", isAvailable: false }];
    expect(isAvailable(avail, 1, "09:00", "17:00")).toBe(false);
  });

  it("returns true when shift is within availability window", () => {
    const avail = [{ dayOfWeek: 1, startTime: "08:00", endTime: "22:00", isAvailable: true }];
    expect(isAvailable(avail, 1, "09:00", "17:00")).toBe(true);
  });

  it("returns false when shift starts before availability", () => {
    const avail = [{ dayOfWeek: 1, startTime: "10:00", endTime: "22:00", isAvailable: true }];
    expect(isAvailable(avail, 1, "09:00", "17:00")).toBe(false);
  });

  it("returns false when shift ends after availability", () => {
    const avail = [{ dayOfWeek: 1, startTime: "08:00", endTime: "16:00", isAvailable: true }];
    expect(isAvailable(avail, 1, "09:00", "17:00")).toBe(false);
  });

  it("returns true when shift exactly matches availability", () => {
    const avail = [{ dayOfWeek: 3, startTime: "09:00", endTime: "17:00", isAvailable: true }];
    expect(isAvailable(avail, 3, "09:00", "17:00")).toBe(true);
  });
});
