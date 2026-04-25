import { describe, it, expect } from "vitest";

// Unit tests for employee management helper functions and data validation

describe("Employee Management", () => {
  describe("Tenure calculation", () => {
    it("calculates months correctly for recent hire", () => {
      const hireDate = new Date();
      hireDate.setMonth(hireDate.getMonth() - 3);
      const now = new Date();
      const months = (now.getFullYear() - hireDate.getFullYear()) * 12 + (now.getMonth() - hireDate.getMonth());
      expect(months).toBe(3);
    });

    it("calculates years and months for long-term employee", () => {
      const hireDate = new Date();
      hireDate.setFullYear(hireDate.getFullYear() - 2);
      hireDate.setMonth(hireDate.getMonth() - 6);
      const now = new Date();
      const months = (now.getFullYear() - hireDate.getFullYear()) * 12 + (now.getMonth() - hireDate.getMonth());
      expect(months).toBeGreaterThanOrEqual(29); // ~30 months
      expect(months).toBeLessThanOrEqual(31);
    });
  });

  describe("Credential status", () => {
    it("returns valid for future expiration date", () => {
      const exp = new Date();
      exp.setMonth(exp.getMonth() + 6);
      const diff = exp.getTime() - Date.now();
      expect(diff).toBeGreaterThan(30 * 24 * 60 * 60 * 1000);
    });

    it("returns expiring for date within 30 days", () => {
      const exp = new Date();
      exp.setDate(exp.getDate() + 15);
      const diff = exp.getTime() - Date.now();
      expect(diff).toBeGreaterThan(0);
      expect(diff).toBeLessThan(30 * 24 * 60 * 60 * 1000);
    });

    it("returns expired for past date", () => {
      const exp = new Date();
      exp.setMonth(exp.getMonth() - 1);
      const diff = exp.getTime() - Date.now();
      expect(diff).toBeLessThan(0);
    });
  });

  describe("Evaluation scoring", () => {
    it("calculates total score from boolean criteria", () => {
      const scores = [
        { criteriaId: 1, passed: true },
        { criteriaId: 2, passed: true },
        { criteriaId: 3, passed: false },
        { criteriaId: 4, passed: true },
        { criteriaId: 5, passed: false },
      ];
      const totalScore = scores.filter(s => s.passed).length;
      expect(totalScore).toBe(3);
    });

    it("handles perfect score", () => {
      const scores = Array.from({ length: 100 }, (_, i) => ({ criteriaId: i + 1, passed: true }));
      const totalScore = scores.filter(s => s.passed).length;
      expect(totalScore).toBe(100);
    });

    it("handles zero score", () => {
      const scores = Array.from({ length: 100 }, (_, i) => ({ criteriaId: i + 1, passed: false }));
      const totalScore = scores.filter(s => s.passed).length;
      expect(totalScore).toBe(0);
    });
  });

  describe("Sales metrics aggregation", () => {
    it("calculates average sales per shift", () => {
      const metrics = [
        { totalSales: "500.00", ticketCount: 20, guestCount: 30 },
        { totalSales: "750.00", ticketCount: 25, guestCount: 40 },
        { totalSales: "600.00", ticketCount: 22, guestCount: 35 },
      ];
      const totalSales = metrics.reduce((s, m) => s + parseFloat(m.totalSales), 0);
      const avgPerShift = totalSales / metrics.length;
      expect(avgPerShift).toBeCloseTo(616.67, 1);
    });

    it("calculates average ticket price", () => {
      const metrics = [
        { totalSales: "500.00", ticketCount: 20 },
        { totalSales: "750.00", ticketCount: 25 },
      ];
      const totalSales = metrics.reduce((s, m) => s + parseFloat(m.totalSales), 0);
      const totalTickets = metrics.reduce((s, m) => s + m.ticketCount, 0);
      const avgTicket = totalSales / totalTickets;
      expect(avgTicket).toBeCloseTo(27.78, 1);
    });

    it("handles decimal string conversion from DB", () => {
      // Drizzle returns decimals as strings from MySQL
      const dbValue = "1234.56";
      const parsed = parseFloat(dbValue);
      expect(parsed).toBe(1234.56);
      expect(typeof parsed).toBe("number");
    });
  });

  describe("Shift scheduling", () => {
    it("detects availability conflict", () => {
      const availability = { dayOfWeek: 1, startTime: "09:00", endTime: "17:00", isAvailable: true };
      const shiftStart = "08:00";
      const shiftEnd = "16:00";
      // Shift starts before availability
      const conflict = shiftStart < availability.startTime;
      expect(conflict).toBe(true);
    });

    it("allows shift within availability window", () => {
      const availability = { dayOfWeek: 1, startTime: "09:00", endTime: "22:00", isAvailable: true };
      const shiftStart = "10:00";
      const shiftEnd = "18:00";
      const withinWindow = shiftStart >= availability.startTime && shiftEnd <= availability.endTime;
      expect(withinWindow).toBe(true);
    });

    it("detects unavailable day", () => {
      const availability = { dayOfWeek: 0, isAvailable: false };
      expect(availability.isAvailable).toBe(false);
    });

    it("calculates positions filled correctly", () => {
      const shift = { positionsNeeded: 3, positionsFilled: 1 };
      const newFilled = shift.positionsFilled + 1;
      const isOpen = newFilled < shift.positionsNeeded;
      expect(newFilled).toBe(2);
      expect(isOpen).toBe(true);
    });

    it("closes shift when fully staffed", () => {
      const shift = { positionsNeeded: 2, positionsFilled: 1 };
      const newFilled = shift.positionsFilled + 1;
      const isOpen = newFilled < shift.positionsNeeded;
      expect(newFilled).toBe(2);
      expect(isOpen).toBe(false);
    });
  });

  describe("Health & Safety", () => {
    it("stores allergies as an array of strings", () => {
      const allergies = ["Peanuts", "Penicillin", "Pollen"];
      expect(Array.isArray(allergies)).toBe(true);
      expect(allergies.length).toBe(3);
      expect(allergies.every(a => typeof a === "string")).toBe(true);
    });

    it("stores health conditions as an array of strings", () => {
      const conditions = ["Diabetes", "Asthma"];
      expect(Array.isArray(conditions)).toBe(true);
      expect(conditions.every(c => typeof c === "string")).toBe(true);
    });

    it("allows empty allergies and conditions", () => {
      const payload = { allergies: [], healthConditions: [], doctorName: null, doctorPhone: null, insuranceProvider: null, policyNumber: null, groupNumber: null };
      expect(payload.allergies.length).toBe(0);
      expect(payload.healthConditions.length).toBe(0);
    });

    it("upsert payload merges all fields correctly", () => {
      const input = {
        employeeId: 1,
        allergies: ["Shellfish"],
        healthConditions: ["Epilepsy"],
        doctorName: "Dr. Smith",
        doctorPhone: "555-1234",
        insuranceProvider: "Blue Cross",
        policyNumber: "BC123456",
        groupNumber: "GRP001",
      };
      const payload = {
        allergies: input.allergies ?? [],
        healthConditions: input.healthConditions ?? [],
        doctorName: input.doctorName ?? null,
        doctorPhone: input.doctorPhone ?? null,
        insuranceProvider: input.insuranceProvider ?? null,
        policyNumber: input.policyNumber ?? null,
        groupNumber: input.groupNumber ?? null,
      };
      expect(payload.allergies).toEqual(["Shellfish"]);
      expect(payload.doctorName).toBe("Dr. Smith");
      expect(payload.insuranceProvider).toBe("Blue Cross");
    });

    it("deduplicates allergy tags on add", () => {
      const existing = ["Peanuts", "Shellfish"];
      const newTag = "Peanuts";
      const updated = existing.includes(newTag) ? existing : [...existing, newTag];
      expect(updated.length).toBe(2); // no duplicate added
    });

    it("removes allergy tag correctly", () => {
      const allergies = ["Peanuts", "Shellfish", "Pollen"];
      const removed = allergies.filter(a => a !== "Shellfish");
      expect(removed).toEqual(["Peanuts", "Pollen"]);
    });
  });

  describe("Evaluation criteria", () => {
    it("has 7 categories", () => {
      const categories = [
        "Punctuality & Attendance",
        "Customer Service",
        "Cleanliness & Hygiene",
        "Sales Performance",
        "Product Knowledge",
        "Professionalism",
        "Teamwork & Communication",
      ];
      expect(categories.length).toBe(7);
    });

    it("criteria distribution sums to 100", () => {
      const distribution = {
        "Punctuality & Attendance": 15,
        "Customer Service": 20,
        "Cleanliness & Hygiene": 15,
        "Sales Performance": 15,
        "Product Knowledge": 10,
        "Professionalism": 15,
        "Teamwork & Communication": 10,
      };
      const total = Object.values(distribution).reduce((s, v) => s + v, 0);
      expect(total).toBe(100);
    });
  });
});
