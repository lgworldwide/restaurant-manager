/**
 * Order Optimization Engine
 *
 * Given a list of items with quantities needed and current prices per vendor,
 * determines the optimal vendor assignment to minimize total cost while
 * respecting per-vendor minimum order thresholds.
 *
 * Strategy:
 * 1. For each item, find the cheapest vendor that has a price.
 * 2. Build initial vendor buckets.
 * 3. For each vendor bucket that falls below its minimum, attempt to pull
 *    items from other vendors (cheapest-first) until the minimum is met,
 *    or mark the vendor as "below minimum" for user review.
 */

export interface PriceOption {
  vendorId: number;
  vendorCode: string;
  vendorName: string;
  price: number; // per unit
}

export interface OrderItemInput {
  itemId: number;
  itemName: string;
  quantity: number;
  priceOptions: PriceOption[];
}

export interface VendorMinimum {
  vendorId: number;
  vendorCode: string;
  vendorName: string;
  minOrderAmount: number;
}

export interface OptimizedLineItem {
  itemId: number;
  itemName: string;
  quantity: number;
  assignedVendorId: number;
  suggestedVendorId: number;
  unitPrice: number;
  lineTotal: number;
  alternativePrices: PriceOption[];
  savings: number; // vs most expensive option
}

export interface VendorOrderSummary {
  vendorId: number;
  vendorCode: string;
  vendorName: string;
  lineItems: OptimizedLineItem[];
  subtotal: number;
  minimumOrderAmount: number;
  meetsMinimum: boolean;
  shortfall: number; // how much below minimum
}

export interface OptimizationResult {
  lineItems: OptimizedLineItem[];
  vendorSummaries: VendorOrderSummary[];
  totalCost: number;
  totalSavings: number;
  itemsWithNoPrices: string[];
  itemsWithSingleVendor: string[];
}

export function runOptimization(
  orderItems: OrderItemInput[],
  vendorMinimums: VendorMinimum[]
): OptimizationResult {
  const minMap = new Map<number, VendorMinimum>(vendorMinimums.map((v) => [v.vendorId, v]));
  const lineItems: OptimizedLineItem[] = [];
  const itemsWithNoPrices: string[] = [];
  const itemsWithSingleVendor: string[] = [];

  // Step 1: Assign each item to cheapest vendor
  for (const item of orderItems) {
    if (item.priceOptions.length === 0) {
      itemsWithNoPrices.push(item.itemName);
      continue;
    }

    if (item.priceOptions.length === 1) {
      itemsWithSingleVendor.push(item.itemName);
    }

    const sorted = [...item.priceOptions].sort((a, b) => a.price - b.price);
    const best = sorted[0]!;
    const worst = sorted[sorted.length - 1]!;
    const lineTotal = best.price * item.quantity;
    const worstTotal = worst.price * item.quantity;

    lineItems.push({
      itemId: item.itemId,
      itemName: item.itemName,
      quantity: item.quantity,
      assignedVendorId: best.vendorId,
      suggestedVendorId: best.vendorId,
      unitPrice: best.price,
      lineTotal,
      alternativePrices: sorted,
      savings: worstTotal - lineTotal,
    });
  }

  // Step 2: Build vendor buckets
  const vendorBuckets = new Map<number, OptimizedLineItem[]>();
  for (const li of lineItems) {
    const bucket = vendorBuckets.get(li.assignedVendorId) ?? [];
    bucket.push(li);
    vendorBuckets.set(li.assignedVendorId, bucket);
  }

  // Step 3: Check minimums and try to consolidate if needed
  for (const [vendorId, bucket] of Array.from(vendorBuckets.entries())) {
    const min = minMap.get(vendorId);
    if (!min || min.minOrderAmount <= 0) continue;
    const subtotal = bucket.reduce((s: number, li: OptimizedLineItem) => s + li.lineTotal, 0);
    if (subtotal >= min.minOrderAmount) continue;

    // This vendor is below minimum — try to pull items from other vendors
    // where this vendor has a price (even if not cheapest)
    const shortfall = min.minOrderAmount - subtotal;
    let pulled = 0;

    // Find items assigned to other vendors where this vendor also has a price
    const candidates = lineItems.filter(
      (li: OptimizedLineItem) =>
        li.assignedVendorId !== vendorId &&
        li.alternativePrices.some((p) => p.vendorId === vendorId)
    );

    // Sort by how much they'd add (largest first) to minimize items moved
    candidates.sort((a, b) => b.lineTotal - a.lineTotal);

    for (const candidate of candidates) {
      if (pulled >= shortfall) break;
      const vendorPrice = candidate.alternativePrices.find((p) => p.vendorId === vendorId);
      if (!vendorPrice) continue;

      // Move this item to this vendor
      const oldVendorId = candidate.assignedVendorId;
      candidate.assignedVendorId = vendorId;
      candidate.unitPrice = vendorPrice.price;
      candidate.lineTotal = vendorPrice.price * candidate.quantity;

      // Update buckets
      const oldBucket = vendorBuckets.get(oldVendorId) ?? [];
      vendorBuckets.set(oldVendorId, oldBucket.filter((li) => li.itemId !== candidate.itemId));
      bucket.push(candidate);

      pulled += candidate.lineTotal;
    }
  }

  // Step 4: Build summaries
  const vendorSummaries: VendorOrderSummary[] = [];
  for (const [vendorId, bucket] of Array.from(vendorBuckets.entries())) {
    if (bucket.length === 0) continue;
    const min = minMap.get(vendorId);
    const subtotal = bucket.reduce((s: number, li: OptimizedLineItem) => s + li.lineTotal, 0);
    const minAmount = min?.minOrderAmount ?? 0;
    vendorSummaries.push({
      vendorId,
      vendorCode: min?.vendorCode ?? "",
      vendorName: min?.vendorName ?? "",
      lineItems: bucket,
      subtotal,
      minimumOrderAmount: minAmount,
      meetsMinimum: subtotal >= minAmount,
      shortfall: Math.max(0, minAmount - subtotal),
    });
  }

  vendorSummaries.sort((a, b) => a.vendorCode.localeCompare(b.vendorCode));

  const totalCost = vendorSummaries.reduce((s, v) => s + v.subtotal, 0);
  const totalSavings = lineItems.reduce((s, li) => s + li.savings, 0);

  return {
    lineItems,
    vendorSummaries,
    totalCost,
    totalSavings,
    itemsWithNoPrices,
    itemsWithSingleVendor,
  };
}
