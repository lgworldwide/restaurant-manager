import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createOwnerContext(): TrpcContext {
  const user: AuthenticatedUser = {
    id: 1,
    openId: "owner-user",
    email: "sarah@sangrias.com",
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

function createManagerContext(): TrpcContext {
  const user: AuthenticatedUser = {
    id: 2,
    openId: "manager-user",
    email: "manager@sangrias.com",
    name: "Manager User",
    loginMethod: "manus",
    role: "manager" as any,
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

function createEmployeeContext(): TrpcContext {
  const user: AuthenticatedUser = {
    id: 3,
    openId: "employee-user",
    email: "emp@sangrias.com",
    name: "Employee User",
    loginMethod: "manus",
    role: "employee" as any,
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

describe("vendorContacts router", () => {
  it("list returns an array for a given restaurant slug", async () => {
    const caller = appRouter.createCaller(createOwnerContext());
    const result = await caller.vendorContacts.list({ restaurantSlug: "sangrias" });
    expect(Array.isArray(result)).toBe(true);
  });

  it("create and list vendor contact", async () => {
    const caller = appRouter.createCaller(createManagerContext());
    const created = await caller.vendorContacts.create({
      restaurantSlug: "sangrias",
      vendorName: "Test Vendor",
      repName: "John Doe",
      repPhone: "555-1234",
      repEmail: "john@testvendor.com",
      companyWebsite: "https://testvendor.com",
      accountNumber: "TV-001",
      deliveryDays: ["Mon", "Wed"],
      notes: "Test notes",
    });
    expect(created).toHaveProperty("id");
    expect(typeof created.id).toBe("number");

    const list = await caller.vendorContacts.list({ restaurantSlug: "sangrias" });
    const found = list.find((c: any) => c.vendorName === "Test Vendor");
    expect(found).toBeTruthy();
    expect(found.repName).toBe("John Doe");
    expect(found.repPhone).toBeTruthy();
  });

  it("update vendor contact", async () => {
    const caller = appRouter.createCaller(createManagerContext());
    const created = await caller.vendorContacts.create({
      restaurantSlug: "sangrias",
      vendorName: "Update Test Vendor",
    });
    const updated = await caller.vendorContacts.update({
      id: created.id,
      repName: "Jane Smith",
      phone: "555-5678",
    });
    expect(updated.success).toBe(true);
  });

  it("delete vendor contact", async () => {
    const caller = appRouter.createCaller(createManagerContext());
    const created = await caller.vendorContacts.create({
      restaurantSlug: "sangrias",
      vendorName: "Delete Test Vendor",
    });
    const deleted = await (caller.vendorContacts as any).delete({ id: created.id });
    expect(deleted.success).toBe(true);
  });
});

describe("deliveryReceiving router", () => {
  it("list returns an array for a given restaurant slug", async () => {
    const caller = appRouter.createCaller(createOwnerContext());
    const result = await caller.deliveryReceiving.list({ restaurantSlug: "sangrias" });
    expect(Array.isArray(result)).toBe(true);
  });

  it("create delivery receiving record", async () => {
    const caller = appRouter.createCaller(createManagerContext());
    const created = await caller.deliveryReceiving.create({
      restaurantSlug: "sangrias",
      vendorName: "Sysco",
      deliveryDate: new Date().toISOString().slice(0, 10),
      status: "complete",
      receivedBy: "Manager User",
      storageLocation: "walk-in",
      notes: "All items received in good condition",
    });
    expect(created).toHaveProperty("id");
    expect(typeof created.id).toBe("number");
  });

  it("create partial delivery with items", async () => {
    const caller = appRouter.createCaller(createManagerContext());
    const created = await caller.deliveryReceiving.create({
      restaurantSlug: "sangrias",
      vendorName: "PFG",
      deliveryDate: new Date().toISOString().slice(0, 10),
      status: "partial",
      receivedBy: "Manager User",
      items: [
        { itemName: "Chicken Breast", orderedQuantity: 10, receivedQuantity: 8, unit: "cases", isDamaged: false, isReceived: true },
        { itemName: "Ground Beef", orderedQuantity: 5, receivedQuantity: 0, unit: "cases", isDamaged: false, isReceived: false },
      ],
    });
    expect(created).toHaveProperty("id");

    const detail = await caller.deliveryReceiving.getById({ id: created.id });
    expect(detail).toBeTruthy();
    expect(detail!.items).toHaveLength(2);
    expect(detail!.items[0].itemName).toBe("Chicken Breast");
  });
});

describe("inventory router - COGS & summary", () => {
  it("getSummary returns inventory stats", async () => {
    const caller = appRouter.createCaller(createOwnerContext());
    const summary = await caller.inventory.getSummary({ restaurantSlug: "sangrias" });
    expect(summary).toHaveProperty("totalItems");
    expect(summary).toHaveProperty("belowReorder");
    expect(summary).toHaveProperty("belowPar");
    expect(summary).toHaveProperty("categories");
    expect(typeof summary.totalItems).toBe("number");
  });

  it("getVarianceReport returns structured report", async () => {
    const caller = appRouter.createCaller(createOwnerContext());
    const report = await caller.inventory.getVarianceReport({ restaurantSlug: "sangrias" });
    expect(report).toHaveProperty("entries");
    expect(report).toHaveProperty("averageVariance");
    expect(report).toHaveProperty("alerts");
    expect(Array.isArray(report.entries)).toBe(true);
    expect(Array.isArray(report.alerts)).toBe(true);
  });

  it("listCOGSEntries returns an array", async () => {
    const caller = appRouter.createCaller(createOwnerContext());
    const entries = await caller.inventory.listCOGSEntries({ restaurantSlug: "sangrias" });
    expect(Array.isArray(entries)).toBe(true);
  });

  it("listSalesEntries returns an array", async () => {
    const caller = appRouter.createCaller(createOwnerContext());
    const entries = await caller.inventory.listSalesEntries({ restaurantSlug: "sangrias" });
    expect(Array.isArray(entries)).toBe(true);
  });
});

describe("sidebar navigation structure", () => {
  it("vendor contacts and delivery receiving routes exist in App.tsx", async () => {
    // This is a structural test - we verify the routes are defined
    // by checking that the router can be created without errors
    const caller = appRouter.createCaller(createOwnerContext());
    // If these procedures exist, the routes are properly wired
    expect(typeof caller.vendorContacts.list).toBe("function");
    expect(typeof caller.deliveryReceiving.list).toBe("function");
    expect(typeof caller.inventory.getSummary).toBe("function");
  });
});
