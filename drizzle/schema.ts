import {
  int,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar,
  decimal,
  boolean,
  json,
} from "drizzle-orm/mysql-core";

// ─── Users ────────────────────────────────────────────────────────────────────
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

// ─── Restaurants ──────────────────────────────────────────────────────────────
export const restaurants = mysqlTable("restaurants", {
  id: int("id").autoincrement().primaryKey(),
  slug: varchar("slug", { length: 32 }).notNull().unique(), // 'sangrias' | 'tipsy-taco'
  name: varchar("name", { length: 128 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Restaurant = typeof restaurants.$inferSelect;

// ─── Vendors ──────────────────────────────────────────────────────────────────
export const vendors = mysqlTable("vendors", {
  id: int("id").autoincrement().primaryKey(),
  code: varchar("code", { length: 4 }).notNull().unique(), // S, R, G, M
  name: varchar("name", { length: 128 }).notNull(),
  shortName: varchar("shortName", { length: 32 }).notNull(),
  minOrderAmount: decimal("minOrderAmount", { precision: 10, scale: 2 }).default("0.00").notNull(),
  isActive: boolean("isActive").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Vendor = typeof vendors.$inferSelect;

// ─── Items ────────────────────────────────────────────────────────────────────
export const items = mysqlTable("items", {
  id: int("id").autoincrement().primaryKey(),
  restaurantId: int("restaurantId").notNull(),
  name: varchar("name", { length: 256 }).notNull(),
  category: varchar("category", { length: 64 }),
  unit: varchar("unit", { length: 32 }), // e.g. 'case', 'lb', 'each'
  notes: text("notes"),
  isActive: boolean("isActive").default(true).notNull(),
  sortOrder: int("sortOrder").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Item = typeof items.$inferSelect;

// ─── Vendor-Item Preferred Vendors (from Tipsy Taco CSV codes) ────────────────
export const itemVendorPreferences = mysqlTable("item_vendor_preferences", {
  id: int("id").autoincrement().primaryKey(),
  itemId: int("itemId").notNull(),
  vendorId: int("vendorId").notNull(),
  isPrimary: boolean("isPrimary").default(false).notNull(),
});

export type ItemVendorPreference = typeof itemVendorPreferences.$inferSelect;

// ─── Price Entries ────────────────────────────────────────────────────────────
export const priceEntries = mysqlTable("price_entries", {
  id: int("id").autoincrement().primaryKey(),
  itemId: int("itemId").notNull(),
  vendorId: int("vendorId").notNull(),
  restaurantId: int("restaurantId").notNull(),
  price: decimal("price", { precision: 10, scale: 4 }).notNull(),
  unit: varchar("unit", { length: 32 }),
  weekOf: timestamp("weekOf").notNull(), // Monday of the week this price applies
  entryMethod: mysqlEnum("entryMethod", ["manual", "bulk_paste", "image_upload"]).default("manual").notNull(),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type PriceEntry = typeof priceEntries.$inferSelect;

// ─── Order Sessions ───────────────────────────────────────────────────────────
export const orderSessions = mysqlTable("order_sessions", {
  id: int("id").autoincrement().primaryKey(),
  restaurantId: int("restaurantId").notNull(),
  weekOf: timestamp("weekOf").notNull(), // Monday of the order week
  status: mysqlEnum("status", ["draft", "quantities_entered", "optimized", "approved", "finalized"])
    .default("draft")
    .notNull(),
  totalEstimatedCost: decimal("totalEstimatedCost", { precision: 10, scale: 2 }),
  totalSavings: decimal("totalSavings", { precision: 10, scale: 2 }),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type OrderSession = typeof orderSessions.$inferSelect;

// ─── Order Items (quantities requested by cooks) ──────────────────────────────
export const orderItems = mysqlTable("order_items", {
  id: int("id").autoincrement().primaryKey(),
  orderSessionId: int("orderSessionId").notNull(),
  itemId: int("itemId").notNull(),
  quantityNeeded: decimal("quantityNeeded", { precision: 10, scale: 2 }).notNull(),
  unit: varchar("unit", { length: 32 }),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type OrderItem = typeof orderItems.$inferSelect;

// ─── Order Line Items (optimized vendor assignments) ─────────────────────────
export const orderLineItems = mysqlTable("order_line_items", {
  id: int("id").autoincrement().primaryKey(),
  orderSessionId: int("orderSessionId").notNull(),
  orderItemId: int("orderItemId").notNull(),
  itemId: int("itemId").notNull(),
  assignedVendorId: int("assignedVendorId").notNull(),
  suggestedVendorId: int("suggestedVendorId").notNull(), // original suggestion before override
  quantity: decimal("quantity", { precision: 10, scale: 2 }).notNull(),
  unitPrice: decimal("unitPrice", { precision: 10, scale: 4 }),
  lineTotal: decimal("lineTotal", { precision: 10, scale: 2 }),
  isOverridden: boolean("isOverridden").default(false).notNull(),
  isApproved: boolean("isApproved").default(false).notNull(),
  deliveryWindow: varchar("deliveryWindow", { length: 32 }), // e.g. 'sun-mon', 'wed-thu'
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type OrderLineItem = typeof orderLineItems.$inferSelect;

// ─── Vendor Delivery Schedules ────────────────────────────────────────────────
export const vendorDeliverySchedules = mysqlTable("vendor_delivery_schedules", {
  id: int("id").autoincrement().primaryKey(),
  restaurantId: int("restaurantId").notNull(),
  vendorId: int("vendorId").notNull(),
  orderDay: mysqlEnum("orderDay", ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"]).notNull(),
  deliveryDay: mysqlEnum("deliveryDay", ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"]).notNull(),
  windowLabel: varchar("windowLabel", { length: 32 }).notNull(), // e.g. 'sun-mon'
});

export type VendorDeliverySchedule = typeof vendorDeliverySchedules.$inferSelect;

// ─── Bar Items (Alcohol/Beverage Catalog) ─────────────────────────────────────
export const barItems = mysqlTable("bar_items", {
  id: int("id").autoincrement().primaryKey(),
  restaurantId: int("restaurantId").notNull(),
  brand: varchar("brand", { length: 128 }).notNull(),
  name: varchar("name", { length: 256 }).notNull(),       // variant name e.g. "Blanco", "Reposado Cristalino"
  spiritType: varchar("spiritType", { length: 64 }).notNull(), // "Tequila", "Mezcal", "Liqueur"
  category: varchar("category", { length: 64 }),          // "Blanco", "Reposado", "Añejo", "Extra Añejo", "Cristalino", "Liqueur", "Other"
  salePrice: decimal("salePrice", { precision: 8, scale: 2 }), // pour price (null = price TBD)
  notes: text("notes"),
  isActive: boolean("isActive").default(true).notNull(),
  sortOrder: int("sortOrder").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type BarItem = typeof barItems.$inferSelect;
export type InsertBarItem = typeof barItems.$inferInsert;

// ─── Bar Inventory ────────────────────────────────────────────────────────────
export const barInventory = mysqlTable("bar_inventory", {
  id: int("id").autoincrement().primaryKey(),
  barItemId: int("barItemId").notNull().unique(),
  restaurantId: int("restaurantId").notNull(),
  bottleCount: decimal("bottleCount", { precision: 6, scale: 1 }).default("0").notNull(), // supports halves
  parLevel: decimal("parLevel", { precision: 6, scale: 1 }).default("2").notNull(),       // minimum bottles to keep
  reorderPoint: decimal("reorderPoint", { precision: 6, scale: 1 }).default("1").notNull(), // trigger reorder when at/below this
  lastCountedAt: timestamp("lastCountedAt"),
  notes: text("notes"),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type BarInventory = typeof barInventory.$inferSelect;
export type InsertBarInventory = typeof barInventory.$inferInsert;
