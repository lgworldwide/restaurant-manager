import { eq, and, desc, asc, inArray, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import {
  users, InsertUser,
  restaurants, vendors, items, itemVendorPreferences,
  priceEntries, orderSessions, orderItems, orderLineItems,
  vendorDeliverySchedules,
  itemVendorAliases, InsertItemVendorAlias,
  priceUploadSessions,
} from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

// ─── Users ────────────────────────────────────────────────────────────────────
export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const db = await getDb();
  if (!db) { console.warn("[Database] Cannot upsert user: database not available"); return; }

  const values: InsertUser = { openId: user.openId };
  const updateSet: Record<string, unknown> = {};
  const textFields = ["name", "email", "loginMethod"] as const;
  type TextField = typeof textFields[number];
  const assignNullable = (field: TextField) => {
    const value = user[field];
    if (value === undefined) return;
    const normalized = value ?? null;
    values[field] = normalized;
    updateSet[field] = normalized;
  };
  textFields.forEach(assignNullable);
  if (user.lastSignedIn !== undefined) { values.lastSignedIn = user.lastSignedIn; updateSet.lastSignedIn = user.lastSignedIn; }
  if (user.role !== undefined) { values.role = user.role; updateSet.role = user.role; }
  else if (user.openId === ENV.ownerOpenId) { values.role = 'admin'; updateSet.role = 'admin'; }
  if (!values.lastSignedIn) values.lastSignedIn = new Date();
  if (Object.keys(updateSet).length === 0) updateSet.lastSignedIn = new Date();
  await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

// ─── Restaurants ──────────────────────────────────────────────────────────────
export async function getAllRestaurants() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(restaurants).orderBy(asc(restaurants.id));
}

export async function getRestaurantBySlug(slug: string) {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select().from(restaurants).where(eq(restaurants.slug, slug)).limit(1);
  return rows[0] ?? null;
}

// ─── Vendors ──────────────────────────────────────────────────────────────────
export async function getAllVendors() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(vendors).orderBy(asc(vendors.id));
}

export async function updateVendorMinimum(vendorId: number, minOrderAmount: string) {
  const db = await getDb();
  if (!db) return;
  await db.update(vendors).set({ minOrderAmount, updatedAt: new Date() }).where(eq(vendors.id, vendorId));
}

// ─── Items ────────────────────────────────────────────────────────────────────
export async function getItemsByRestaurant(restaurantId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(items)
    .where(and(eq(items.restaurantId, restaurantId), eq(items.isActive, true)))
    .orderBy(asc(items.sortOrder), asc(items.name));
}

export async function getItemVendorPreferences(itemIds: number[]) {
  const db = await getDb();
  if (!db) return [];
  if (itemIds.length === 0) return [];
  return db.select().from(itemVendorPreferences).where(inArray(itemVendorPreferences.itemId, itemIds));
}

// ─── Price Entries ────────────────────────────────────────────────────────────
export async function upsertPriceEntry(data: {
  itemId: number;
  vendorId: number;
  restaurantId: number;
  price: string;
  unit?: string;
  weekOf: Date;
  entryMethod: "manual" | "bulk_paste" | "image_upload";
  notes?: string;
}) {
  const db = await getDb();
  if (!db) return;
  // Check if entry exists for this item+vendor+restaurant+weekOf
  const weekStart = getWeekStart(data.weekOf);
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 7);

  const existing = await db.select().from(priceEntries).where(
    and(
      eq(priceEntries.itemId, data.itemId),
      eq(priceEntries.vendorId, data.vendorId),
      eq(priceEntries.restaurantId, data.restaurantId),
      sql`${priceEntries.weekOf} >= ${weekStart} AND ${priceEntries.weekOf} < ${weekEnd}`
    )
  ).limit(1);

  if (existing.length > 0) {
    await db.update(priceEntries).set({
      price: data.price,
      unit: data.unit,
      entryMethod: data.entryMethod,
      notes: data.notes,
      updatedAt: new Date(),
    }).where(eq(priceEntries.id, existing[0]!.id));
    return existing[0]!.id;
  } else {
    const [result] = await db.insert(priceEntries).values({
      ...data,
      weekOf: weekStart,
    }).$returningId();
    return result?.id;
  }
}

export async function getPricesForWeek(restaurantId: number, weekOf: Date) {
  const db = await getDb();
  if (!db) return [];
  const weekStart = getWeekStart(weekOf);
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 7);
  return db.select().from(priceEntries).where(
    and(
      eq(priceEntries.restaurantId, restaurantId),
      sql`${priceEntries.weekOf} >= ${weekStart} AND ${priceEntries.weekOf} < ${weekEnd}`
    )
  );
}

export async function getPriceHistory(itemId: number, vendorId: number, restaurantId: number, limit = 12) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(priceEntries).where(
    and(
      eq(priceEntries.itemId, itemId),
      eq(priceEntries.vendorId, vendorId),
      eq(priceEntries.restaurantId, restaurantId),
    )
  ).orderBy(desc(priceEntries.weekOf)).limit(limit);
}

export async function getLatestPricesForRestaurant(restaurantId: number) {
  const db = await getDb();
  if (!db) return [];
  // Get the most recent price per item+vendor combo
  return db.select().from(priceEntries)
    .where(eq(priceEntries.restaurantId, restaurantId))
    .orderBy(desc(priceEntries.weekOf));
}

// ─── Order Sessions ───────────────────────────────────────────────────────────
export async function createOrderSession(restaurantId: number, weekOf: Date, notes?: string) {
  const db = await getDb();
  if (!db) return null;
  const weekStart = getWeekStart(weekOf);
  const [result] = await db.insert(orderSessions).values({
    restaurantId,
    weekOf: weekStart,
    status: "draft",
    notes,
  }).$returningId();
  return result?.id ?? null;
}

export async function getOrderSessions(restaurantId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(orderSessions)
    .where(eq(orderSessions.restaurantId, restaurantId))
    .orderBy(desc(orderSessions.weekOf));
}

export async function getOrderSession(sessionId: number) {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select().from(orderSessions).where(eq(orderSessions.id, sessionId)).limit(1);
  return rows[0] ?? null;
}

export async function updateOrderSessionStatus(
  sessionId: number,
  status: "draft" | "quantities_entered" | "optimized" | "approved" | "finalized",
  extras?: { totalEstimatedCost?: string; totalSavings?: string }
) {
  const db = await getDb();
  if (!db) return;
  await db.update(orderSessions).set({
    status,
    ...extras,
    updatedAt: new Date(),
  }).where(eq(orderSessions.id, sessionId));
}

// ─── Order Items ──────────────────────────────────────────────────────────────
export async function upsertOrderItem(sessionId: number, itemId: number, quantityNeeded: string, unit?: string, notes?: string) {
  const db = await getDb();
  if (!db) return;
  const existing = await db.select().from(orderItems).where(
    and(eq(orderItems.orderSessionId, sessionId), eq(orderItems.itemId, itemId))
  ).limit(1);
  if (existing.length > 0) {
    await db.update(orderItems).set({ quantityNeeded, unit, notes }).where(eq(orderItems.id, existing[0]!.id));
    return existing[0]!.id;
  } else {
    const [result] = await db.insert(orderItems).values({ orderSessionId: sessionId, itemId, quantityNeeded, unit, notes }).$returningId();
    return result?.id;
  }
}

export async function getOrderItems(sessionId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(orderItems).where(eq(orderItems.orderSessionId, sessionId));
}

export async function deleteOrderItem(sessionId: number, itemId: number) {
  const db = await getDb();
  if (!db) return;
  await db.delete(orderItems).where(
    and(eq(orderItems.orderSessionId, sessionId), eq(orderItems.itemId, itemId))
  );
}

// ─── Order Line Items ─────────────────────────────────────────────────────────
export async function saveOrderLineItems(lineItems: Array<{
  orderSessionId: number;
  orderItemId: number;
  itemId: number;
  assignedVendorId: number;
  suggestedVendorId: number;
  quantity: string;
  unitPrice?: string;
  lineTotal?: string;
  deliveryWindow?: string;
}>) {
  const db = await getDb();
  if (!db) return;
  // Delete existing line items for this session
  await db.delete(orderLineItems).where(eq(orderLineItems.orderSessionId, lineItems[0]?.orderSessionId ?? 0));
  if (lineItems.length > 0) {
    for (const li of lineItems) {
      await db.insert(orderLineItems).values({ ...li, isOverridden: false, isApproved: false });
    }
  }
}

export async function getOrderLineItems(sessionId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(orderLineItems).where(eq(orderLineItems.orderSessionId, sessionId));
}

export async function overrideLineItemVendor(lineItemId: number, newVendorId: number, newUnitPrice?: string) {
  const db = await getDb();
  if (!db) return;
  const lineTotal = newUnitPrice
    ? await db.select().from(orderLineItems).where(eq(orderLineItems.id, lineItemId)).limit(1).then(rows => {
        const row = rows[0];
        if (!row) return undefined;
        return (parseFloat(newUnitPrice) * parseFloat(String(row.quantity))).toFixed(2);
      })
    : undefined;
  await db.update(orderLineItems).set({
    assignedVendorId: newVendorId,
    unitPrice: newUnitPrice,
    lineTotal: lineTotal ?? undefined,
    isOverridden: true,
    updatedAt: new Date(),
  }).where(eq(orderLineItems.id, lineItemId));
}

export async function approveAllLineItems(sessionId: number) {
  const db = await getDb();
  if (!db) return;
  await db.update(orderLineItems).set({ isApproved: true, updatedAt: new Date() })
    .where(eq(orderLineItems.orderSessionId, sessionId));
}

// ─── Delivery Schedules ───────────────────────────────────────────────────────
export async function getDeliverySchedules(restaurantId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(vendorDeliverySchedules).where(eq(vendorDeliverySchedules.restaurantId, restaurantId));
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
export function getWeekStart(date: Date): Date {
  // Use UTC methods to avoid timezone-offset issues when comparing with DB timestamps
  const d = new Date(date);
  const day = d.getUTCDay(); // 0=Sun
  const diff = d.getUTCDate() - day + (day === 0 ? -6 : 1); // Monday
  d.setUTCDate(diff);
  d.setUTCHours(0, 0, 0, 0);
  return d;
}


// ─── Item Vendor Aliases ─────────────────────────────────────────────────────

/** Get all aliases for a specific item */
export async function getAliasesForItem(itemId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(itemVendorAliases).where(eq(itemVendorAliases.itemId, itemId));
}

/** Get all aliases for a specific vendor (used for auto-matching) */
export async function getAliasesForVendor(vendorId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(itemVendorAliases).where(eq(itemVendorAliases.vendorId, vendorId));
}

/** Get all aliases with item and vendor info for a restaurant */
export async function getAllAliasesForRestaurant(restaurantId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({
      aliasId: itemVendorAliases.id,
      itemId: itemVendorAliases.itemId,
      itemName: items.name,
      itemCategory: items.category,
      vendorId: itemVendorAliases.vendorId,
      vendorCode: vendors.code,
      vendorName: vendors.name,
      vendorItemName: itemVendorAliases.vendorItemName,
      vendorItemCode: itemVendorAliases.vendorItemCode,
      isPricedByWeight: itemVendorAliases.isPricedByWeight,
      packSize: itemVendorAliases.packSize,
      vendorCategory: itemVendorAliases.vendorCategory,
      lastMatchedAt: itemVendorAliases.lastMatchedAt,
    })
    .from(itemVendorAliases)
    .innerJoin(items, eq(itemVendorAliases.itemId, items.id))
    .innerJoin(vendors, eq(itemVendorAliases.vendorId, vendors.id))
    .where(eq(items.restaurantId, restaurantId))
    .orderBy(asc(items.name), asc(vendors.code));
}

/** Create or update an alias */
export async function upsertAlias(data: {
  itemId: number;
  vendorId: number;
  vendorItemName?: string | null;
  vendorItemCode?: string | null;
  isPricedByWeight?: boolean;
  packSize?: string | null;
  vendorCategory?: string | null;
}) {
  const db = await getDb();
  if (!db) return null;

  // Check if alias already exists for this item+vendor
  const existing = await db
    .select()
    .from(itemVendorAliases)
    .where(and(eq(itemVendorAliases.itemId, data.itemId), eq(itemVendorAliases.vendorId, data.vendorId)))
    .limit(1);

  if (existing.length > 0) {
    await db
      .update(itemVendorAliases)
      .set({
        vendorItemName: data.vendorItemName ?? existing[0].vendorItemName,
        vendorItemCode: data.vendorItemCode ?? existing[0].vendorItemCode,
        isPricedByWeight: data.isPricedByWeight ?? existing[0].isPricedByWeight,
        packSize: data.packSize ?? existing[0].packSize,
        vendorCategory: data.vendorCategory ?? existing[0].vendorCategory,
        lastMatchedAt: new Date(),
      })
      .where(eq(itemVendorAliases.id, existing[0].id));
    return existing[0].id;
  } else {
    const result = await db.insert(itemVendorAliases).values({
      itemId: data.itemId,
      vendorId: data.vendorId,
      vendorItemName: data.vendorItemName ?? null,
      vendorItemCode: data.vendorItemCode ?? null,
      isPricedByWeight: data.isPricedByWeight ?? false,
      packSize: data.packSize ?? null,
      vendorCategory: data.vendorCategory ?? null,
      lastMatchedAt: new Date(),
    });
    return result[0].insertId;
  }
}

/** Delete an alias */
export async function deleteAlias(aliasId: number) {
  const db = await getDb();
  if (!db) return;
  await db.delete(itemVendorAliases).where(eq(itemVendorAliases.id, aliasId));
}

/** Auto-match vendor items to master list using stored aliases */
export async function autoMatchVendorItems(
  vendorId: number,
  restaurantId: number,
  vendorItems: Array<{ name: string; code?: string; price: number; unit?: string; packSize?: string; category?: string; isPricedByWeight?: boolean }>
): Promise<{
  matched: Array<{ vendorItem: typeof vendorItems[0]; itemId: number; itemName: string; aliasId: number; matchType: 'code' | 'name' }>;
  unmatched: Array<typeof vendorItems[0]>;
}> {
  const db = await getDb();
  if (!db) return { matched: [], unmatched: vendorItems };

  // Get all existing aliases for this vendor
  const aliases = await db
    .select()
    .from(itemVendorAliases)
    .innerJoin(items, eq(itemVendorAliases.itemId, items.id))
    .where(and(eq(itemVendorAliases.vendorId, vendorId), eq(items.restaurantId, restaurantId)));

  // Build lookup maps
  const codeMap = new Map<string, { itemId: number; itemName: string; aliasId: number }>();
  const nameMap = new Map<string, { itemId: number; itemName: string; aliasId: number }>();

  for (const a of aliases) {
    if (a.item_vendor_aliases.vendorItemCode) {
      codeMap.set(a.item_vendor_aliases.vendorItemCode.toLowerCase().trim(), {
        itemId: a.items.id,
        itemName: a.items.name,
        aliasId: a.item_vendor_aliases.id,
      });
    }
    if (a.item_vendor_aliases.vendorItemName) {
      nameMap.set(a.item_vendor_aliases.vendorItemName.toLowerCase().trim(), {
        itemId: a.items.id,
        itemName: a.items.name,
        aliasId: a.item_vendor_aliases.id,
      });
    }
  }

  const matched: Array<{ vendorItem: typeof vendorItems[0]; itemId: number; itemName: string; aliasId: number; matchType: 'code' | 'name' }> = [];
  const unmatched: Array<typeof vendorItems[0]> = [];

  for (const vi of vendorItems) {
    // Try matching by code first
    if (vi.code) {
      const byCode = codeMap.get(vi.code.toLowerCase().trim());
      if (byCode) {
        matched.push({ vendorItem: vi, ...byCode, matchType: 'code' });
        continue;
      }
    }
    // Try matching by name
    const byName = nameMap.get(vi.name.toLowerCase().trim());
    if (byName) {
      matched.push({ vendorItem: vi, ...byName, matchType: 'name' });
      continue;
    }
    unmatched.push(vi);
  }

  return { matched, unmatched };
}

/** Get all items for a restaurant (for matching UI) */
export async function getItemsForRestaurant(restaurantId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(items)
    .where(and(eq(items.restaurantId, restaurantId), eq(items.isActive, true)))
    .orderBy(asc(items.name));
}

/** Create a price upload session */
export async function createPriceUploadSession(data: {
  restaurantId: number;
  vendorId: number;
  fileName?: string;
  itemsMatched: number;
  itemsUnmatched: number;
  itemsTotal: number;
}) {
  const db = await getDb();
  if (!db) return null;
  const result = await db.insert(priceUploadSessions).values(data);
  return result[0].insertId;
}

/** Update price upload session status */
export async function updatePriceUploadSessionStatus(sessionId: number, status: 'confirmed' | 'cancelled') {
  const db = await getDb();
  if (!db) return;
  await db.update(priceUploadSessions).set({ status }).where(eq(priceUploadSessions.id, sessionId));
}
