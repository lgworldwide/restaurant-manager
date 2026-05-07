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
  role: mysqlEnum("role", ["user", "admin", "owner", "manager", "employee"]).default("user").notNull(),
  restaurantSlug: varchar("restaurantSlug", { length: 100 }),
  employeeId: int("employeeId"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});
export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;;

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

// ─── Bar Inventory Count Logs (snapshots for variance tracking) ───────────────
// Each time a bar manager does a count, a snapshot is stored here.
// Future: compare against sales data to detect overpouring/theft.
export const barInventoryLogs = mysqlTable("bar_inventory_logs", {
  id: int("id").autoincrement().primaryKey(),
  restaurantId: int("restaurantId").notNull(),
  barItemId: int("barItemId").notNull(),
  countedAt: timestamp("countedAt").defaultNow().notNull(),
  bottleCount: decimal("bottleCount", { precision: 6, scale: 1 }).notNull(),
  countedBy: varchar("countedBy", { length: 128 }), // optional staff name
  notes: text("notes"),
});
export type BarInventoryLog = typeof barInventoryLogs.$inferSelect;

// ─── Bar Recipes ──────────────────────────────────────────────────────────────
// A recipe is a named drink (e.g. "Classic Margarita") with a list of ingredients.
// Used to calculate expected spirit consumption from Toast POS sales data.
export const barRecipes = mysqlTable("bar_recipes", {
  id: int("id").autoincrement().primaryKey(),
  restaurantId: int("restaurantId").notNull(),
  name: varchar("name", { length: 256 }).notNull(),         // e.g. "Classic Margarita"
  category: varchar("category", { length: 64 }),            // e.g. "Margarita", "Shot", "Cocktail"
  description: text("description"),
  glassType: varchar("glassType", { length: 64 }),          // e.g. "Rocks", "Martini", "Shot"
  isActive: boolean("isActive").default(true).notNull(),
  // Toast POS menu item name — used to match against sales data in future
  toastMenuItemName: varchar("toastMenuItemName", { length: 256 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type BarRecipe = typeof barRecipes.$inferSelect;
export type InsertBarRecipe = typeof barRecipes.$inferInsert;

// ─── Bar Recipe Ingredients ───────────────────────────────────────────────────
// Each ingredient line in a recipe. Links to a bar_item (spirit) or a free-text
// ingredient (e.g. "lime juice", "salt rim") that isn't tracked in bar_items.
export const barRecipeIngredients = mysqlTable("bar_recipe_ingredients", {
  id: int("id").autoincrement().primaryKey(),
  recipeId: int("recipeId").notNull(),
  // If the ingredient is a tracked spirit, link to bar_items; otherwise null
  barItemId: int("barItemId"),
  // Free-text name for non-spirit ingredients (lime juice, simple syrup, etc.)
  ingredientName: varchar("ingredientName", { length: 256 }).notNull(),
  // Quantity in oz (standard US bar measure)
  quantityOz: decimal("quantityOz", { precision: 5, scale: 2 }).notNull(),
  unit: varchar("unit", { length: 32 }).default("oz").notNull(), // oz, dash, splash, etc.
  notes: text("notes"), // e.g. "fresh squeezed", "floated"
  sortOrder: int("sortOrder").default(0).notNull(),
});
export type BarRecipeIngredient = typeof barRecipeIngredients.$inferSelect;
export type InsertBarRecipeIngredient = typeof barRecipeIngredients.$inferInsert;

// ─── Toast POS Sales Sessions (future integration) ────────────────────────────
// When Toast CSV/data is uploaded, each upload creates a session here.
// Each session covers a date range (e.g. one week of sales).
export const barSalesSessions = mysqlTable("bar_sales_sessions", {
  id: int("id").autoincrement().primaryKey(),
  restaurantId: int("restaurantId").notNull(),
  periodStart: timestamp("periodStart").notNull(),
  periodEnd: timestamp("periodEnd").notNull(),
  sourceFile: varchar("sourceFile", { length: 256 }),  // original filename
  uploadedAt: timestamp("uploadedAt").defaultNow().notNull(),
  notes: text("notes"),
});
export type BarSalesSession = typeof barSalesSessions.$inferSelect;

// ─── Toast POS Sales Items (future integration) ───────────────────────────────
// Individual menu items sold during a sales session.
// toastMenuItemName is matched against barRecipes.toastMenuItemName to calculate
// expected spirit consumption.
export const barSalesItems = mysqlTable("bar_sales_items", {
  id: int("id").autoincrement().primaryKey(),
  salesSessionId: int("salesSessionId").notNull(),
  restaurantId: int("restaurantId").notNull(),
  toastMenuItemName: varchar("toastMenuItemName", { length: 256 }).notNull(),
  quantitySold: int("quantitySold").notNull(),
  // Resolved recipe link (null if no recipe match found)
  recipeId: int("recipeId"),
  // Calculated expected oz consumed = quantitySold × recipe total oz per spirit
  expectedOzConsumed: decimal("expectedOzConsumed", { precision: 8, scale: 2 }),
});
export type BarSalesItem = typeof barSalesItems.$inferSelect;

// ─── Bar Variance Reports (future: theft/overpouring detection) ───────────────
// Computed when Toast sales data + inventory counts are both available for a period.
// variance = expected_consumed - actual_consumed
// Positive variance = more used than expected (overpouring or theft)
// Negative variance = less used than expected (underpour or data gap)
export const barVarianceReports = mysqlTable("bar_variance_reports", {
  id: int("id").autoincrement().primaryKey(),
  restaurantId: int("restaurantId").notNull(),
  salesSessionId: int("salesSessionId").notNull(),
  barItemId: int("barItemId").notNull(),
  periodStart: timestamp("periodStart").notNull(),
  periodEnd: timestamp("periodEnd").notNull(),
  // From inventory count logs
  openingBottleCount: decimal("openingBottleCount", { precision: 6, scale: 1 }),
  closingBottleCount: decimal("closingBottleCount", { precision: 6, scale: 1 }),
  bottlesReceived: decimal("bottlesReceived", { precision: 6, scale: 1 }).default("0"),
  actualOzConsumed: decimal("actualOzConsumed", { precision: 8, scale: 2 }),
  // From Toast sales × recipe
  expectedOzConsumed: decimal("expectedOzConsumed", { precision: 8, scale: 2 }),
  // variance = actualOzConsumed - expectedOzConsumed
  varianceOz: decimal("varianceOz", { precision: 8, scale: 2 }),
  variancePct: decimal("variancePct", { precision: 6, scale: 2 }),
  generatedAt: timestamp("generatedAt").defaultNow().notNull(),
});
export type BarVarianceReport = typeof barVarianceReports.$inferSelect;

// ─── Tequila Education Profiles ───────────────────────────────────────────────
// Staff education database: flavor profiles, ratings, distillery info for all
// tequila/mezcal/liqueur bottles in the bar catalog.
export const tequilaProfiles = mysqlTable("tequila_profiles", {
  id: int("id").autoincrement().primaryKey(),
  brand: varchar("brand", { length: 100 }).notNull(),
  variant: varchar("variant", { length: 150 }).notNull(),
  spiritType: varchar("spiritType", { length: 50 }).default("Tequila"),
  distilleryName: varchar("distilleryName", { length: 200 }),
  nomNumber: varchar("nomNumber", { length: 20 }),
  region: varchar("region", { length: 100 }),
  agaveType: varchar("agaveType", { length: 100 }),
  productionMethod: text("productionMethod"),
  abv: decimal("abv", { precision: 5, scale: 2 }),
  ageStatement: varchar("ageStatement", { length: 200 }),
  nose: text("nose"),
  palate: text("palate"),
  finish: text("finish"),
  flavorTags: text("flavorTags"),
  ratingScore: int("ratingScore"),
  ratingSource: varchar("ratingSource", { length: 100 }),
  awards: text("awards"),
  priceRange: varchar("priceRange", { length: 50 }),
  funFact: text("funFact"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type TequilaProfile = typeof tequilaProfiles.$inferSelect;

// ─── Catering Section (Sangrias) ──────────────────────────────────────────────

// Catering events — each event is a delivery/pickup job
export const cateringEvents = mysqlTable("catering_events", {
  id: int("id").autoincrement().primaryKey(),
  restaurantSlug: varchar("restaurantSlug", { length: 50 }).notNull().default("sangrias"),
  eventName: varchar("eventName", { length: 200 }).notNull(),
  clientName: varchar("clientName", { length: 200 }).notNull(),
  clientPhone: varchar("clientPhone", { length: 30 }),
  clientEmail: varchar("clientEmail", { length: 200 }),
  eventDate: varchar("eventDate", { length: 20 }).notNull(), // YYYY-MM-DD
  eventTime: varchar("eventTime", { length: 20 }),
  guestCount: int("guestCount"),
  deliveryType: varchar("deliveryType", { length: 20 }).notNull().default("pickup"), // pickup | delivery
  deliveryAddress: text("deliveryAddress"),
  deliveryNotes: text("deliveryNotes"),
  menuSummary: text("menuSummary"), // free-text summary of what was ordered
  // Packing workflow status
  packingStatus: varchar("packingStatus", { length: 30 }).notNull().default("pending"), // pending | kitchen_confirmed | driver_confirmed | delivered
  kitchenConfirmedAt: timestamp("kitchenConfirmedAt"),
  kitchenConfirmedBy: varchar("kitchenConfirmedBy", { length: 100 }),
  driverConfirmedAt: timestamp("driverConfirmedAt"),
  driverConfirmedBy: varchar("driverConfirmedBy", { length: 100 }),
  deliveredAt: timestamp("deliveredAt"),
  driverNotes: text("driverNotes"),
  // Driver assignment
  assignedDriverId: int("assignedDriverId"),
  assignedDriverName: varchar("assignedDriverName", { length: 100 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type CateringEvent = typeof cateringEvents.$inferSelect;

// Catering inventory — ingredients/supplies tracked separately from food ordering
export const cateringInventory = mysqlTable("catering_inventory", {
  id: int("id").autoincrement().primaryKey(),
  restaurantSlug: varchar("restaurantSlug", { length: 50 }).notNull().default("sangrias"),
  category: varchar("category", { length: 100 }).notNull(), // Taco Bar, Fajita Bar, Box Lunch, Sides, Dips, Supplies
  name: varchar("name", { length: 200 }).notNull(),
  unit: varchar("unit", { length: 50 }).notNull().default("each"), // each, lb, oz, pint, pack, case
  currentQty: decimal("currentQty", { precision: 8, scale: 2 }).notNull().default("0"),
  parLevel: decimal("parLevel", { precision: 8, scale: 2 }).default("0"),
  reorderPoint: decimal("reorderPoint", { precision: 8, scale: 2 }).default("0"),
  notes: text("notes"),
  isActive: boolean("isActive").notNull().default(true),
  sortOrder: int("sortOrder").notNull().default(0),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type CateringInventoryItem = typeof cateringInventory.$inferSelect;

// Packing list items — individual items that need to be packed for an event
export const cateringPackingItems = mysqlTable("catering_packing_items", {
  id: int("id").autoincrement().primaryKey(),
  eventId: int("eventId").notNull(),
  inventoryItemId: int("inventoryItemId"), // nullable — can be a custom item
  itemName: varchar("itemName", { length: 200 }).notNull(),
  quantity: decimal("quantity", { precision: 8, scale: 2 }).notNull().default("1"),
  unit: varchar("unit", { length: 50 }).notNull().default("each"),
  notes: text("notes"),
  // Two-step confirmation
  kitchenChecked: boolean("kitchenChecked").notNull().default(false),
  driverChecked: boolean("driverChecked").notNull().default(false),
  sortOrder: int("sortOrder").notNull().default(0),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type CateringPackingItem = typeof cateringPackingItems.$inferSelect;


// ─── Employee Management ────────────────────────────────────────────
export const employees = mysqlTable("employees", {
  id: int("id").autoincrement().primaryKey(),
  restaurantSlug: varchar("restaurantSlug", { length: 50 }).notNull(),
  firstName: varchar("firstName", { length: 100 }).notNull(),
  lastName: varchar("lastName", { length: 100 }).notNull(),
  hireDate: timestamp("hireDate").notNull(),
  role: varchar("role", { length: 50 }).notNull(), // Server, Bartender, Cook, Host, Manager, Busser, Floor Manager
  phone: varchar("phone", { length: 30 }),
  emergencyContactName: varchar("emergencyContactName", { length: 200 }),
  emergencyContactPhone: varchar("emergencyContactPhone", { length: 30 }),
  photoUrl: text("photoUrl"),
  handbookAgreed: boolean("handbookAgreed").notNull().default(false),
  handbookSignedDate: timestamp("handbookSignedDate"),
  isActive: boolean("isActive").notNull().default(true),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type Employee = typeof employees.$inferSelect;

export const employeeCredentials = mysqlTable("employee_credentials", {
  id: int("id").autoincrement().primaryKey(),
  employeeId: int("employeeId").notNull(),
  type: varchar("type", { length: 50 }).notNull(), // bar_license, food_handler, custom
  credentialName: varchar("credentialName", { length: 200 }).notNull(),
  expirationDate: timestamp("expirationDate"),
  issuedDate: timestamp("issuedDate"),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type EmployeeCredential = typeof employeeCredentials.$inferSelect;

export const evaluationCriteria = mysqlTable("evaluation_criteria", {
  id: int("id").autoincrement().primaryKey(),
  restaurantSlug: varchar("restaurantSlug", { length: 50 }).notNull(),
  category: varchar("category", { length: 100 }).notNull(),
  name: varchar("name", { length: 300 }).notNull(),
  sortOrder: int("sortOrder").notNull().default(0),
  isActive: boolean("isActive").notNull().default(true),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type EvaluationCriteria = typeof evaluationCriteria.$inferSelect;

export const evaluations = mysqlTable("evaluations", {
  id: int("id").autoincrement().primaryKey(),
  employeeId: int("employeeId").notNull(),
  evaluatorName: varchar("evaluatorName", { length: 200 }).notNull(),
  evaluationDate: timestamp("evaluationDate").notNull(),
  totalScore: int("totalScore").notNull().default(0),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type Evaluation = typeof evaluations.$inferSelect;

export const evaluationScores = mysqlTable("evaluation_scores", {
  id: int("id").autoincrement().primaryKey(),
  evaluationId: int("evaluationId").notNull(),
  criteriaId: int("criteriaId").notNull(),
  passed: boolean("passed").notNull().default(false),
});
export type EvaluationScore = typeof evaluationScores.$inferSelect;

export const employeeSalesMetrics = mysqlTable("employee_sales_metrics", {
  id: int("id").autoincrement().primaryKey(),
  employeeId: int("employeeId").notNull(),
  shiftDate: timestamp("shiftDate").notNull(),
  totalSales: decimal("totalSales", { precision: 10, scale: 2 }).notNull().default("0"),
  ticketCount: int("ticketCount").notNull().default(0),
  guestCount: int("guestCount").notNull().default(0),
  source: varchar("source", { length: 20 }).notNull().default("manual"), // toast_csv, manual
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type EmployeeSalesMetric = typeof employeeSalesMetrics.$inferSelect;


// ─── Shift Scheduling ───────────────────────────────────────────────
export const shifts = mysqlTable("shifts", {
  id: int("id").autoincrement().primaryKey(),
  restaurantSlug: varchar("restaurantSlug", { length: 50 }).notNull(),
  shiftDate: timestamp("shiftDate").notNull(),
  startTime: varchar("startTime", { length: 10 }).notNull(), // "09:00"
  endTime: varchar("endTime", { length: 10 }).notNull(), // "17:00"
  roleNeeded: varchar("roleNeeded", { length: 50 }).notNull(),
  positionsNeeded: int("positionsNeeded").notNull().default(1),
  positionsFilled: int("positionsFilled").notNull().default(0),
  isOpen: boolean("isOpen").notNull().default(true),
  notes: text("notes"),
  shiftType: varchar("shiftType", { length: 30 }).default("mid"), // open, close, mid, double, first_cut
  checkoutStatus: varchar("checkoutStatus", { length: 30 }).default("not_required"), // not_required, pending, checked_out
  checkoutVerifiedBy: varchar("checkoutVerifiedBy", { length: 200 }),
  checkoutVerifiedAt: timestamp("checkoutVerifiedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type Shift = typeof shifts.$inferSelect;

export const shiftAssignments = mysqlTable("shift_assignments", {
  id: int("id").autoincrement().primaryKey(),
  shiftId: int("shiftId").notNull(),
  employeeId: int("employeeId").notNull(),
  status: varchar("status", { length: 30 }).notNull().default("assigned"), // assigned, claimed, swap_requested, dropped
  assignedBy: varchar("assignedBy", { length: 200 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type ShiftAssignment = typeof shiftAssignments.$inferSelect;

export const employeeAvailability = mysqlTable("employee_availability", {
  id: int("id").autoincrement().primaryKey(),
  employeeId: int("employeeId").notNull(),
  dayOfWeek: int("dayOfWeek").notNull(), // 0=Sun, 1=Mon, ..., 6=Sat
  startTime: varchar("startTime", { length: 10 }).notNull(), // "09:00"
  endTime: varchar("endTime", { length: 10 }).notNull(), // "22:00"
  isAvailable: boolean("isAvailable").notNull().default(true),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type EmployeeAvailabilityRow = typeof employeeAvailability.$inferSelect;

export const shiftSwapRequests = mysqlTable("shift_swap_requests", {
  id: int("id").autoincrement().primaryKey(),
  shiftAssignmentId: int("shiftAssignmentId").notNull(),
  requestedById: int("requestedById").notNull(),
  targetEmployeeId: int("targetEmployeeId"),
  status: varchar("status", { length: 30 }).notNull().default("pending"), // pending, approved, denied
  reason: text("reason"),
  managerNotes: text("managerNotes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type ShiftSwapRequest = typeof shiftSwapRequests.$inferSelect;

// ─── Employee Health & Safety ─────────────────────────────────────────────────
export const employeeHealthSafety = mysqlTable("employee_health_safety", {
  id: int("id").autoincrement().primaryKey(),
  employeeId: int("employeeId").notNull().unique(),
  // Allergies stored as JSON array of strings
  allergies: json("allergies").$type<string[]>().notNull().default([]),
  // Health conditions stored as JSON array of strings
  healthConditions: json("healthConditions").$type<string[]>().notNull().default([]),
  // Doctor info
  doctorName: varchar("doctorName", { length: 200 }),
  doctorPhone: varchar("doctorPhone", { length: 30 }),
  // Insurance info
  insuranceProvider: varchar("insuranceProvider", { length: 200 }),
  policyNumber: varchar("policyNumber", { length: 100 }),
  groupNumber: varchar("groupNumber", { length: 100 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type EmployeeHealthSafety = typeof employeeHealthSafety.$inferSelect;


// ─── User Accounts (Custom Login & RBAC) ──────────────────────────────────────
export const userAccounts = mysqlTable("user_accounts", {
  id: int("id").autoincrement().primaryKey(),
  username: varchar("username", { length: 100 }).notNull().unique(),
  passwordHash: varchar("passwordHash", { length: 255 }).notNull(),
  role: varchar("role", { length: 20 }).notNull().default("employee"), // owner | manager | employee
  employeeId: int("employeeId"), // nullable FK to employees table (for manager/employee roles)
  restaurantSlug: varchar("restaurantSlug", { length: 100 }), // nullable — which restaurant they belong to (null = all for owner)
  displayName: varchar("displayName", { length: 200 }).notNull(),
  isActive: boolean("isActive").notNull().default(true),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type UserAccount = typeof userAccounts.$inferSelect;


// ─── Automated Inventory Tracking ──────────────────────────────────────────────
export const inventoryItems = mysqlTable("inventory_items", {
  id: int("id").autoincrement().primaryKey(),
  restaurantSlug: varchar("restaurantSlug", { length: 100 }).notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  category: varchar("category", { length: 100 }).notNull(), // Food, Liquor, Beer, Dry Goods, Cocktail Ingredients, etc.
  currentStock: decimal("currentStock", { precision: 10, scale: 2 }).notNull().default("0"),
  parLevel: decimal("parLevel", { precision: 10, scale: 2 }).notNull(), // Ideal stock level
  reorderPoint: decimal("reorderPoint", { precision: 10, scale: 2 }).notNull(), // When to reorder
  unitOfMeasure: varchar("unitOfMeasure", { length: 50 }).notNull(), // "case", "bottle", "lb", "oz", etc.
  preferredVendor: varchar("preferredVendor", { length: 100 }), // FK to vendors
  vendorItemCode: varchar("vendorItemCode", { length: 100 }), // Item code from vendor
  lastCountDate: timestamp("lastCountDate"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type InventoryItem = typeof inventoryItems.$inferSelect;

export const inventoryCounts = mysqlTable("inventory_counts", {
  id: int("id").autoincrement().primaryKey(),
  inventoryItemId: int("inventoryItemId").notNull(),
  countedByUserId: int("countedByUserId"), // FK to users table
  countDate: timestamp("countDate").notNull(),
  countedQuantity: decimal("countedQuantity", { precision: 10, scale: 2 }).notNull(),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type InventoryCount = typeof inventoryCounts.$inferSelect;

export const vendorRebatePrograms = mysqlTable("vendor_rebate_programs", {
  id: int("id").autoincrement().primaryKey(),
  vendorId: int("vendorId").notNull(), // FK to vendors
  rebatePercentage: decimal("rebatePercentage", { precision: 5, scale: 2 }).notNull(), // e.g., 3.00 for 3%
  qualifyingMinimumSpend: decimal("qualifyingMinimumSpend", { precision: 12, scale: 2 }).notNull(), // Dollar amount
  qualifyingCategories: text("qualifyingCategories"), // JSON array of categories or null for all
  trackingPeriod: varchar("trackingPeriod", { length: 20 }).notNull(), // "week", "month", "quarter"
  startDate: varchar("startDate", { length: 10 }).notNull(),
  endDate: varchar("endDate", { length: 10 }),
  isActive: boolean("isActive").notNull().default(true),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type VendorRebateProgram = typeof vendorRebatePrograms.$inferSelect;

export const vendorVolumeIncentives = mysqlTable("vendor_volume_incentives", {
  id: int("id").autoincrement().primaryKey(),
  vendorId: int("vendorId").notNull(), // FK to vendors
  productName: varchar("productName", { length: 255 }).notNull(),
  requiredQuantity: decimal("requiredQuantity", { precision: 10, scale: 2 }).notNull(),
  requiredUnit: varchar("requiredUnit", { length: 50 }).notNull(), // "case", "bottle", etc.
  freeProductReceived: varchar("freeProductReceived", { length: 255 }).notNull(),
  dealExpirationDate: varchar("dealExpirationDate", { length: 10 }),
  isActive: boolean("isActive").notNull().default(true),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type VendorVolumeIncentive = typeof vendorVolumeIncentives.$inferSelect;

export const vendorTieredPricing = mysqlTable("vendor_tiered_pricing", {
  id: int("id").autoincrement().primaryKey(),
  vendorId: int("vendorId").notNull(), // FK to vendors
  productName: varchar("productName", { length: 255 }).notNull(),
  tierThresholds: text("tierThresholds").notNull(), // JSON: [{minQty, maxQty, pricePerUnit}]
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type VendorTieredPricing = typeof vendorTieredPricing.$inferSelect;

export const vendorPromotionalDeals = mysqlTable("vendor_promotional_deals", {
  id: int("id").autoincrement().primaryKey(),
  vendorId: int("vendorId").notNull(), // FK to vendors
  productNames: text("productNames").notNull(), // JSON array
  dealDescription: varchar("dealDescription", { length: 500 }).notNull(),
  discountAmount: decimal("discountAmount", { precision: 10, scale: 2 }), // Fixed discount
  discountPercentage: decimal("discountPercentage", { precision: 5, scale: 2 }), // Percentage discount
  startDate: varchar("startDate", { length: 10 }).notNull(),
  endDate: varchar("endDate", { length: 10 }).notNull(),
  isActive: boolean("isActive").notNull().default(true),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type VendorPromotionalDeal = typeof vendorPromotionalDeals.$inferSelect;

export const vendorMinimumRequirements = mysqlTable("vendor_minimum_requirements", {
  id: int("id").autoincrement().primaryKey(),
  vendorId: int("vendorId").notNull(), // FK to vendors
  minimumType: varchar("minimumType", { length: 50 }).notNull(), // "dollar", "cases", "both"
  minimumValue: decimal("minimumValue", { precision: 12, scale: 2 }).notNull(),
  appliesToDeliveryDays: text("appliesToDeliveryDays"), // JSON array of day names or null for all days
  appliesToCategories: text("appliesToCategories"), // JSON array of categories or null for all
  isActive: boolean("isActive").notNull().default(true),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type VendorMinimumRequirement = typeof vendorMinimumRequirements.$inferSelect;

export const cogsEntries = mysqlTable("cogs_entries", {
  id: int("id").autoincrement().primaryKey(),
  restaurantSlug: varchar("restaurantSlug", { length: 100 }).notNull(),
  weekStartDate: varchar("weekStartDate", { length: 10 }).notNull(),
  totalCost: decimal("totalCost", { precision: 12, scale: 2 }).notNull(),
  theoreticalUsage: text("theoreticalUsage"), // JSON: {itemId: quantity}
  actualUsage: text("actualUsage"), // JSON: {itemId: quantity}
  variancePercentage: decimal("variancePercentage", { precision: 5, scale: 2 }), // Calculated variance
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type COGSEntry = typeof cogsEntries.$inferSelect;

export const salesDataEntries = mysqlTable("sales_data_entries", {
  id: int("id").autoincrement().primaryKey(),
  restaurantSlug: varchar("restaurantSlug", { length: 100 }).notNull(),
  entryDate: varchar("entryDate", { length: 10 }).notNull(),
  inventoryItemId: int("inventoryItemId"), // FK to inventory_items (nullable for manual entries)
  itemName: varchar("itemName", { length: 255 }), // For manual entries
  quantitySold: decimal("quantitySold", { precision: 10, scale: 2 }).notNull(),
  source: varchar("source", { length: 50 }).notNull(), // "manual", "toast"
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type SalesDataEntry = typeof salesDataEntries.$inferSelect;


// ─── Vendor Contacts ─────────────────────────────────────────────────────────
export const vendorContacts = mysqlTable("vendor_contacts", {
  id: int("id").autoincrement().primaryKey(),
  vendorName: varchar("vendorName", { length: 200 }).notNull(),
  repName: varchar("repName", { length: 200 }),
  repPhone: varchar("repPhone", { length: 50 }),
  repEmail: varchar("repEmail", { length: 200 }),
  companyWebsite: varchar("companyWebsite", { length: 500 }),
  accountNumber: varchar("accountNumber", { length: 100 }),
  deliveryDays: json("deliveryDays").$type<string[]>(),
  notes: text("notes"),
  restaurantSlug: varchar("restaurantSlug", { length: 100 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type VendorContact = typeof vendorContacts.$inferSelect;

// ─── Delivery Receivings ─────────────────────────────────────────────────────
export const deliveryReceivings = mysqlTable("delivery_receivings", {
  id: int("id").autoincrement().primaryKey(),
  restaurantSlug: varchar("restaurantSlug", { length: 100 }).notNull(),
  vendorName: varchar("vendorName", { length: 200 }).notNull(),
  deliveryDate: timestamp("deliveryDate").notNull(),
  receivedByUserId: int("receivedByUserId"),
  receivedByName: varchar("receivedByName", { length: 200 }),
  status: varchar("status", { length: 30 }).notNull().default("complete"), // complete, partial, issue
  notes: text("notes"),
  photoUrls: json("photoUrls").$type<string[]>(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type DeliveryReceiving = typeof deliveryReceivings.$inferSelect;

export const deliveryReceivingItems = mysqlTable("delivery_receiving_items", {
  id: int("id").autoincrement().primaryKey(),
  deliveryReceivingId: int("deliveryReceivingId").notNull(),
  itemName: varchar("itemName", { length: 255 }).notNull(),
  orderedQuantity: decimal("orderedQuantity", { precision: 10, scale: 2 }),
  receivedQuantity: decimal("receivedQuantity", { precision: 10, scale: 2 }),
  isDamaged: boolean("isDamaged").default(false).notNull(),
  storageLocation: varchar("storageLocation", { length: 100 }),
  notes: text("notes"),
});
export type DeliveryReceivingItem = typeof deliveryReceivingItems.$inferSelect;


// ─── Digital Checklists ─────────────────────────────────────────────────────
export const checklistTemplates = mysqlTable("checklist_templates", {
  id: int("id").autoincrement().primaryKey(),
  restaurantSlug: varchar("restaurantSlug", { length: 100 }).notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  category: varchar("category", { length: 100 }).notNull(), // opening, closing, foh, bar, cleaning, manager, temperature, ice_machine
  tasks: json("tasks").$type<{ id: string; label: string; requiresTemp?: boolean; requiresNote?: boolean }[]>().notNull(),
  isActive: boolean("isActive").notNull().default(true),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type ChecklistTemplate = typeof checklistTemplates.$inferSelect;

export const checklistCompletions = mysqlTable("checklist_completions", {
  id: int("id").autoincrement().primaryKey(),
  templateId: int("templateId").notNull(),
  restaurantSlug: varchar("restaurantSlug", { length: 100 }).notNull(),
  completedByUserId: int("completedByUserId"),
  completedByName: varchar("completedByName", { length: 200 }).notNull(),
  shiftType: varchar("shiftType", { length: 30 }).notNull(), // open, close, mid, all_day
  taskResults: json("taskResults").$type<{ taskId: string; completed: boolean; tempValue?: string; note?: string }[]>().notNull(),
  completionPercentage: int("completionPercentage").notNull().default(0),
  notes: text("notes"),
  completedAt: timestamp("completedAt").defaultNow().notNull(),
});
export type ChecklistCompletion = typeof checklistCompletions.$inferSelect;

// ─── Wedding Hub ────────────────────────────────────────────────────────────
export const weddings = mysqlTable("weddings", {
  id: int("id").autoincrement().primaryKey(),
  restaurantSlug: varchar("restaurantSlug", { length: 100 }).notNull(),
  brideName: varchar("brideName", { length: 200 }),
  groomName: varchar("groomName", { length: 200 }),
  weddingDate: timestamp("weddingDate").notNull(),
  weddingTime: varchar("weddingTime", { length: 20 }),
  guestCount: int("guestCount"),
  contactName: varchar("contactName", { length: 200 }),
  contactPhone: varchar("contactPhone", { length: 50 }),
  contactEmail: varchar("contactEmail", { length: 320 }),
  venueName: varchar("venueName", { length: 255 }),
  venueContactName: varchar("venueContactName", { length: 200 }),
  venuePhone: varchar("venuePhone", { length: 50 }),
  venueEmail: varchar("venueEmail", { length: 320 }),
  venueAddress: text("venueAddress"),
  paymentStatus: varchar("paymentStatus", { length: 30 }).notNull().default("pending"), // pending, deposit_paid, balance_due, fully_paid, overdue
  totalAmount: decimal("totalAmount", { precision: 10, scale: 2 }),
  depositAmount: decimal("depositAmount", { precision: 10, scale: 2 }),
  allergies: text("allergies"),
  specialRequests: text("specialRequests"),
  menuDetails: text("menuDetails"),
  pipelineStage: varchar("pipelineStage", { length: 30 }).notNull().default("inquiry"), // inquiry, consultation, proposal, contract, planning, event_day, follow_up
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type Wedding = typeof weddings.$inferSelect;

export const weddingStaffAssignments = mysqlTable("wedding_staff_assignments", {
  id: int("id").autoincrement().primaryKey(),
  weddingId: int("weddingId").notNull(),
  employeeId: int("employeeId").notNull(),
  role: varchar("role", { length: 100 }),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type WeddingStaffAssignment = typeof weddingStaffAssignments.$inferSelect;

export const weddingFiles = mysqlTable("wedding_files", {
  id: int("id").autoincrement().primaryKey(),
  weddingId: int("weddingId").notNull(),
  fileType: varchar("fileType", { length: 30 }).notNull(), // invoice, photo, contract, other
  fileUrl: text("fileUrl").notNull(),
  fileKey: text("fileKey").notNull(),
  fileName: varchar("fileName", { length: 500 }),
  uploadedByName: varchar("uploadedByName", { length: 200 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type WeddingFile = typeof weddingFiles.$inferSelect;

// ─── Task & Request Tracker ─────────────────────────────────────────────────
export const taskRequests = mysqlTable("task_requests", {
  id: int("id").autoincrement().primaryKey(),
  restaurantSlug: varchar("restaurantSlug", { length: 100 }).notNull(),
  category: varchar("category", { length: 50 }).notNull(), // customer_complaint, donation_request, vendor_request, partnership, general
  requesterName: varchar("requesterName", { length: 200 }),
  requesterContact: varchar("requesterContact", { length: 300 }),
  dateReceived: timestamp("dateReceived").notNull(),
  priority: varchar("priority", { length: 20 }).notNull().default("medium"), // low, medium, high, urgent
  assignedTo: varchar("assignedTo", { length: 200 }),
  status: varchar("status", { length: 30 }).notNull().default("new"), // new, in_progress, waiting, resolved
  dueDate: timestamp("dueDate"),
  description: text("description"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type TaskRequest = typeof taskRequests.$inferSelect;

export const taskRequestNotes = mysqlTable("task_request_notes", {
  id: int("id").autoincrement().primaryKey(),
  taskRequestId: int("taskRequestId").notNull(),
  authorName: varchar("authorName", { length: 200 }).notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type TaskRequestNote = typeof taskRequestNotes.$inferSelect;

export const taskRequestFiles = mysqlTable("task_request_files", {
  id: int("id").autoincrement().primaryKey(),
  taskRequestId: int("taskRequestId").notNull(),
  fileUrl: text("fileUrl").notNull(),
  fileKey: text("fileKey").notNull(),
  fileName: varchar("fileName", { length: 500 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type TaskRequestFile = typeof taskRequestFiles.$inferSelect;

// ─── Employee Ticket System ─────────────────────────────────────────────────
export const employeeTickets = mysqlTable("employee_tickets", {
  id: int("id").autoincrement().primaryKey(),
  restaurantSlug: varchar("restaurantSlug", { length: 100 }).notNull(),
  submittedByUserId: int("submittedByUserId"),
  submittedByName: varchar("submittedByName", { length: 200 }).notNull(),
  category: varchar("category", { length: 50 }).notNull(), // workplace_concern, equipment_problem, schedule_conflict, interpersonal, suggestion, meeting_request
  subject: varchar("subject", { length: 500 }).notNull(),
  description: text("description"),
  priority: varchar("priority", { length: 20 }).notNull().default("medium"), // low, medium, high, urgent
  assignedTo: varchar("assignedTo", { length: 200 }),
  status: varchar("status", { length: 30 }).notNull().default("submitted"), // submitted, acknowledged, in_progress, resolved
  isSensitive: boolean("isSensitive").notNull().default(false),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type EmployeeTicket = typeof employeeTickets.$inferSelect;

export const employeeTicketMessages = mysqlTable("employee_ticket_messages", {
  id: int("id").autoincrement().primaryKey(),
  ticketId: int("ticketId").notNull(),
  authorName: varchar("authorName", { length: 200 }).notNull(),
  authorRole: varchar("authorRole", { length: 30 }).notNull(), // employee, manager, owner
  content: text("content").notNull(),
  isInternalNote: boolean("isInternalNote").notNull().default(false),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type EmployeeTicketMessage = typeof employeeTicketMessages.$inferSelect;

// ─── Shift Templates ────────────────────────────────────────────────────────
export const shiftTemplates = mysqlTable("shift_templates", {
  id: int("id").autoincrement().primaryKey(),
  restaurantSlug: varchar("restaurantSlug", { length: 100 }).notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  positions: json("positions").$type<{ role: string; count: number }[]>().notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type ShiftTemplate = typeof shiftTemplates.$inferSelect;

// ─── Employee License Files ─────────────────────────────────────────────────
export const employeeLicenseFiles = mysqlTable("employee_license_files", {
  id: int("id").autoincrement().primaryKey(),
  employeeId: int("employeeId").notNull(),
  credentialId: int("credentialId"), // optional FK to employee_credentials
  fileUrl: text("fileUrl").notNull(),
  fileKey: text("fileKey").notNull(),
  fileName: varchar("fileName", { length: 500 }),
  uploadedByName: varchar("uploadedByName", { length: 200 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type EmployeeLicenseFile = typeof employeeLicenseFiles.$inferSelect;

// ─── Inventory Uploads History ──────────────────────────────────────────────
export const inventoryUploads = mysqlTable("inventory_uploads", {
  id: int("id").primaryKey().autoincrement(),
  restaurantSlug: varchar("restaurant_slug", { length: 100 }).notNull(),
  uploadedByName: varchar("uploaded_by_name", { length: 255 }).notNull(),
  fileName: varchar("file_name", { length: 500 }).notNull(),
  itemsUpdated: int("items_updated").notNull().default(0),
  itemsCreated: int("items_created").notNull().default(0),
  totalRows: int("total_rows").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ─── Time Cards ──────────────────────────────────────────────────────────────
// employee_roles: maps an employee to a role with a pay rate
// An employee can have multiple roles (e.g. bartender + server) each with its own rate.
export const employeeRoles = mysqlTable("employee_roles", {
  id: int("id").autoincrement().primaryKey(),
  employeeId: int("employeeId").notNull(),
  restaurantSlug: varchar("restaurantSlug", { length: 50 }).notNull(),
  roleName: varchar("roleName", { length: 80 }).notNull(), // "Bartender", "Server", "Cook", etc.
  payRate: decimal("payRate", { precision: 8, scale: 2 }).notNull().default("0.00"), // hourly rate
  isDefault: boolean("isDefault").notNull().default(false), // primary role for this employee
  isActive: boolean("isActive").notNull().default(true),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type EmployeeRole = typeof employeeRoles.$inferSelect;

// timecard_entries: one row per shift worked
// Supports both manual entry (startTime/endTime strings) and future barcode/NFC scan-in
// (clockInAt/clockOutAt timestamps). Hours are always stored as decimal for calculations.
export const timecardEntries = mysqlTable("timecard_entries", {
  id: int("id").autoincrement().primaryKey(),
  employeeId: int("employeeId").notNull(),
  employeeRoleId: int("employeeRoleId"), // FK to employee_roles; null = role unknown
  restaurantSlug: varchar("restaurantSlug", { length: 50 }).notNull(),
  shiftDate: timestamp("shiftDate").notNull(),           // date of the shift (midnight UTC)
  startTime: varchar("startTime", { length: 10 }).notNull(), // "09:00" (24h)
  endTime: varchar("endTime", { length: 10 }).notNull(),     // "17:00" (24h)
  hoursWorked: decimal("hoursWorked", { precision: 6, scale: 2 }).notNull(), // calculated
  payRate: decimal("payRate", { precision: 8, scale: 2 }).notNull().default("0.00"), // snapshot at time of entry
  totalPay: decimal("totalPay", { precision: 10, scale: 2 }).notNull().default("0.00"), // hoursWorked * payRate
  // NFC / barcode scan-in support (future)
  clockInAt: timestamp("clockInAt"),   // actual scan-in timestamp (null = manual entry)
  clockOutAt: timestamp("clockOutAt"), // actual scan-out timestamp (null = manual entry)
  scanDeviceId: varchar("scanDeviceId", { length: 100 }), // device/terminal ID for NFC/barcode
  entryMethod: mysqlEnum("entryMethod", ["manual", "csv_import", "nfc_scan", "barcode_scan"]).notNull().default("manual"),
  weekStartDate: timestamp("weekStartDate").notNull(), // ISO week start (Sunday) for grouping
  notes: text("notes"),
  importBatchId: varchar("importBatchId", { length: 64 }), // groups rows from the same CSV import
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type TimecardEntry = typeof timecardEntries.$inferSelect;

// timecard_imports: audit log for CSV uploads
export const timecardImports = mysqlTable("timecard_imports", {
  id: int("id").autoincrement().primaryKey(),
  restaurantSlug: varchar("restaurantSlug", { length: 50 }).notNull(),
  fileName: varchar("fileName", { length: 500 }).notNull(),
  weekStartDate: timestamp("weekStartDate").notNull(),
  weekEndDate: timestamp("weekEndDate").notNull(),
  totalEmployees: int("totalEmployees").notNull().default(0),
  totalShifts: int("totalShifts").notNull().default(0),
  totalHours: decimal("totalHours", { precision: 8, scale: 2 }).notNull().default("0.00"),
  importedByName: varchar("importedByName", { length: 200 }),
  batchId: varchar("batchId", { length: 64 }).notNull().unique(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type TimecardImport = typeof timecardImports.$inferSelect;

// ─── Alcohol Safety & Compliance ─────────────────────────────────────────────
export const alcoholCertifications = mysqlTable("alcohol_certifications", {
  id: int("id").autoincrement().primaryKey(),
  employeeId: int("employeeId").notNull(),
  restaurantSlug: varchar("restaurantSlug", { length: 100 }).notNull(),
  completedAt: timestamp("completedAt").notNull(),
  expiresAt: timestamp("expiresAt").notNull(),
  quizScore: int("quizScore").notNull(),
  status: mysqlEnum("status", ["current", "expiring_soon", "expired"]).default("current").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const alcoholQuizAttempts = mysqlTable("alcohol_quiz_attempts", {
  id: int("id").autoincrement().primaryKey(),
  employeeId: int("employeeId").notNull(),
  restaurantSlug: varchar("restaurantSlug", { length: 100 }).notNull(),
  attemptedAt: timestamp("attemptedAt").defaultNow().notNull(),
  score: int("score").notNull(),
  totalQuestions: int("totalQuestions").notNull(),
  passed: boolean("passed").notNull(),
  answers: json("answers"),
});

export const alcoholIncidents = mysqlTable("alcohol_incidents", {
  id: int("id").autoincrement().primaryKey(),
  restaurantSlug: varchar("restaurantSlug", { length: 100 }).notNull(),
  date: varchar("date", { length: 10 }).notNull(),
  time: varchar("time", { length: 8 }),
  employeeId: int("employeeId"),
  employeeName: varchar("employeeName", { length: 200 }),
  incidentType: mysqlEnum("incidentType", ["underage_attempt", "fake_id", "over_service", "refusal", "other"]).notNull(),
  description: text("description").notNull(),
  outcome: text("outcome"),
  idConfiscated: boolean("idConfiscated").default(false),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

// ─── Master Item Aliases (Vendor-specific names/codes for each item) ─────────
// Each row maps a master item to its vendor-specific name and product code.
// Used for auto-matching when vendor price files are uploaded.
export const itemVendorAliases = mysqlTable("item_vendor_aliases", {
  id: int("id").autoincrement().primaryKey(),
  itemId: int("itemId").notNull(),
  vendorId: int("vendorId").notNull(),
  vendorItemName: varchar("vendorItemName", { length: 512 }), // What the vendor calls this item
  vendorItemCode: varchar("vendorItemCode", { length: 64 }),  // SUPC, Product Number, Item Number, etc.
  isPricedByWeight: boolean("isPricedByWeight").default(false).notNull(),
  packSize: varchar("packSize", { length: 128 }),             // e.g. "6/12 Cnt", "1 GAL"
  vendorCategory: varchar("vendorCategory", { length: 128 }), // Category from vendor file
  lastMatchedAt: timestamp("lastMatchedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type ItemVendorAlias = typeof itemVendorAliases.$inferSelect;
export type InsertItemVendorAlias = typeof itemVendorAliases.$inferInsert;

// ─── Price Upload Sessions (track each file upload for history) ──────────────
export const priceUploadSessions = mysqlTable("price_upload_sessions", {
  id: int("id").autoincrement().primaryKey(),
  restaurantId: int("restaurantId").notNull(),
  vendorId: int("vendorId").notNull(),
  fileName: varchar("fileName", { length: 256 }),
  uploadedAt: timestamp("uploadedAt").defaultNow().notNull(),
  itemsMatched: int("itemsMatched").default(0).notNull(),
  itemsUnmatched: int("itemsUnmatched").default(0).notNull(),
  itemsTotal: int("itemsTotal").default(0).notNull(),
  status: mysqlEnum("status", ["pending", "confirmed", "cancelled"]).default("pending").notNull(),
});

export type PriceUploadSession = typeof priceUploadSessions.$inferSelect;
