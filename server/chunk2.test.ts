import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createOwnerContext(): TrpcContext {
  const user: AuthenticatedUser = {
    id: 1,
    openId: "owner-user",
    email: "sarah@test.com",
    name: "Sarah Owner",
    loginMethod: "manus",
    role: "owner",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  return {
    user,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: () => {} } as unknown as TrpcContext["res"],
  };
}

const caller = appRouter.createCaller(createOwnerContext());

describe("Checklists Router", () => {
  it("lists checklist templates", async () => {
    const templates = await caller.checklists.listTemplates({
      restaurantSlug: "sangrias",
    });
    expect(Array.isArray(templates)).toBe(true);
  });

  it("creates a checklist template", async () => {
    const template = await caller.checklists.createTemplate({
      restaurantSlug: "sangrias",
      name: "Test Opening Checklist",
      category: "opening",
      tasks: [
        { id: "1", label: "Turn on lights" },
        { id: "2", label: "Start coffee machine" },
      ],
    });
    expect(template).toBeDefined();
    expect(template.id).toBeGreaterThan(0);
  });

  it("lists completions", async () => {
    const completions = await caller.checklists.listCompletions({
      restaurantSlug: "sangrias",
    });
    expect(Array.isArray(completions)).toBe(true);
  });
});

describe("Weddings Router", () => {
  it("lists weddings", async () => {
    const weddings = await caller.weddings.list({
      restaurantSlug: "sangrias",
    });
    expect(Array.isArray(weddings)).toBe(true);
  });

  it("creates a wedding", async () => {
    const wedding = await caller.weddings.create({
      restaurantSlug: "sangrias",
      brideName: "Jane",
      groomName: "John",
      weddingDate: "2026-08-15",
      guestCount: 120,
      venue: "Main Hall",
      notes: "Test wedding",
    });
    expect(wedding).toBeDefined();
    expect(wedding.id).toBeGreaterThan(0);
  });

  it("lists weddings after creation", async () => {
    const weddings = await caller.weddings.list({
      restaurantSlug: "sangrias",
    });
    expect(weddings.length).toBeGreaterThanOrEqual(1);
    const found = weddings.find((w: any) => w.brideName === "Jane");
    expect(found).toBeDefined();
  });
});

describe("Task Requests Router", () => {
  it("lists task requests", async () => {
    const tasks = await caller.taskRequests.list({
      restaurantSlug: "sangrias",
    });
    expect(Array.isArray(tasks)).toBe(true);
  });

  it("creates a task request", async () => {
    const task = await caller.taskRequests.create({
      restaurantSlug: "sangrias",
      title: "Fix broken chair",
      description: "Chair in dining area is wobbly",
      category: "maintenance",
      priority: "medium",
      requestedBy: "Sarah",
    });
    expect(task).toBeDefined();
    expect(task.id).toBeGreaterThan(0);
  });

  it("updates a task request status", async () => {
    const tasks = await caller.taskRequests.list({ restaurantSlug: "sangrias" });
    const task = tasks.find((t: any) => t.title === "Fix broken chair");
    if (task) {
      const updated = await caller.taskRequests.update({
        id: task.id,
        status: "in_progress",
      });
      expect(updated).toBeDefined();
    }
  });
});

describe("Employee Tickets Router", () => {
  it("lists employee tickets", async () => {
    const tickets = await caller.employeeTickets.list({
      restaurantSlug: "sangrias",
    });
    expect(Array.isArray(tickets)).toBe(true);
  });

  it("creates an employee ticket", async () => {
    const ticket = await caller.employeeTickets.create({
      restaurantSlug: "sangrias",
      subject: "Schedule conflict",
      description: "I have a conflict next Friday",
      category: "scheduling",
      priority: "medium",
      submittedByName: "Test Employee",
    });
    expect(ticket).toBeDefined();
    expect(ticket.id).toBeGreaterThan(0);
  });

  it("lists tickets after creation", async () => {
    const tickets = await caller.employeeTickets.list({ restaurantSlug: "sangrias" });
    expect(tickets.length).toBeGreaterThanOrEqual(1);
    const found = tickets.find((t: any) => t.subject === "Schedule conflict");
    expect(found).toBeDefined();
  });
});

describe("Shift Templates", () => {
  it("lists shift templates", async () => {
    const templates = await caller.employees.listShiftTemplates({
      restaurantSlug: "sangrias",
    });
    expect(Array.isArray(templates)).toBe(true);
  });

  it("creates a shift template", async () => {
    const template = await caller.employees.createShiftTemplate({
      restaurantSlug: "sangrias",
      name: "Friday Night Test",
      positions: [
        { role: "Server", count: 3 },
        { role: "Bartender", count: 2 },
        { role: "Host", count: 1 },
      ],
    });
    expect(template).toBeDefined();
    expect(template.id).toBeGreaterThan(0);
  });

  it("deletes a shift template", async () => {
    const templates = await caller.employees.listShiftTemplates({ restaurantSlug: "sangrias" });
    const tmpl = templates.find((t: any) => t.name === "Friday Night Test");
    if (tmpl) {
      const result = await caller.employees.deleteShiftTemplate({ id: tmpl.id });
      expect(result.success).toBe(true);
    }
  });
});
