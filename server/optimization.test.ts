import { describe, it, expect } from "vitest";
import { runOptimization, OrderItemInput, VendorMinimum } from "./optimization";

const VENDOR_MINIMUMS: VendorMinimum[] = [
  { vendorId: 1, vendorCode: "S", vendorName: "Sysco", minOrderAmount: 0 },
  { vendorId: 2, vendorCode: "R", vendorName: "PFG", minOrderAmount: 0 },
  { vendorId: 3, vendorCode: "G", vendorName: "Greco", minOrderAmount: 0 },
  { vendorId: 4, vendorCode: "M", vendorName: "Martin Brothers", minOrderAmount: 0 },
];

function makeItem(itemId: number, quantity: number, prices: Record<number, number>): OrderItemInput {
  return {
    itemId,
    itemName: `Item ${itemId}`,
    quantity,
    priceOptions: Object.entries(prices).map(([vid, price]) => ({
      vendorId: parseInt(vid),
      vendorCode: `V${vid}`,
      vendorName: `Vendor ${vid}`,
      price,
    })),
  };
}

describe("runOptimization", () => {
  it("assigns each item to the vendor with the lowest price", () => {
    const orderItems = [
      makeItem(1, 10, { 1: 12.50, 2: 11.00, 3: 13.00 }), // vendor 2 cheapest
      makeItem(2, 5, { 1: 5.00, 2: 6.00, 3: 4.50 }),       // vendor 3 cheapest
    ];
    const result = runOptimization(orderItems, VENDOR_MINIMUMS);
    const item1 = result.lineItems.find((a) => a.itemId === 1);
    const item2 = result.lineItems.find((a) => a.itemId === 2);
    expect(item1?.assignedVendorId).toBe(2);
    expect(item2?.assignedVendorId).toBe(3);
  });

  it("calculates correct total cost", () => {
    const orderItems = [makeItem(1, 4, { 1: 10.00, 2: 8.00 })];
    const result = runOptimization(orderItems, VENDOR_MINIMUMS);
    expect(result.totalCost).toBeCloseTo(32.00, 2); // 4 * 8.00
  });

  it("calculates savings vs most expensive vendor", () => {
    const orderItems = [makeItem(1, 2, { 1: 5.00, 2: 10.00 })];
    const result = runOptimization(orderItems, VENDOR_MINIMUMS);
    expect(result.totalSavings).toBeCloseTo(10.00, 2); // saved 5/unit * 2 units
  });

  it("skips items with no price data", () => {
    const orderItems = [
      makeItem(1, 3, { 1: 5.00 }),
      { itemId: 99, itemName: "Unknown Item", quantity: 2, priceOptions: [] },
    ];
    const result = runOptimization(orderItems, VENDOR_MINIMUMS);
    expect(result.lineItems).toHaveLength(1);
    expect(result.itemsWithNoPrices).toContain("Unknown Item");
  });

  it("returns empty result for empty order", () => {
    const result = runOptimization([], VENDOR_MINIMUMS);
    expect(result.lineItems).toHaveLength(0);
    expect(result.totalCost).toBe(0);
    expect(result.totalSavings).toBe(0);
  });

  it("generates correct vendor summaries", () => {
    const orderItems = [
      makeItem(1, 2, { 1: 5.00, 2: 10.00 }), // goes to vendor 1
      makeItem(2, 3, { 1: 8.00, 2: 6.00 }),   // goes to vendor 2
    ];
    const result = runOptimization(orderItems, VENDOR_MINIMUMS);
    const v1 = result.vendorSummaries.find((s) => s.vendorId === 1);
    const v2 = result.vendorSummaries.find((s) => s.vendorId === 2);
    expect(v1).toBeDefined();
    expect(v2).toBeDefined();
    expect(v1!.lineItems).toHaveLength(1);
    expect(v2!.lineItems).toHaveLength(1);
    expect(v1!.subtotal).toBeCloseTo(10.00, 2);
    expect(v2!.subtotal).toBeCloseTo(18.00, 2);
  });

  it("marks vendor as below minimum when threshold not met", () => {
    const minimumsWithThreshold: VendorMinimum[] = [
      { vendorId: 1, vendorCode: "S", vendorName: "Sysco", minOrderAmount: 500 },
      { vendorId: 2, vendorCode: "R", vendorName: "PFG", minOrderAmount: 0 },
    ];
    const orderItems = [makeItem(1, 1, { 1: 5.00 })]; // only $5, below $500 min
    const result = runOptimization(orderItems, minimumsWithThreshold);
    const v1 = result.vendorSummaries.find((s) => s.vendorId === 1);
    expect(v1?.meetsMinimum).toBe(false);
    expect(v1?.shortfall).toBeGreaterThan(0);
  });
});
