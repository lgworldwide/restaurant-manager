/**
 * Seed script — run once to populate restaurants, vendors, items, delivery schedules.
 * Called from the tRPC router's seed procedure (admin only).
 */
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import {
  restaurants,
  vendors,
  items,
  itemVendorPreferences,
  vendorDeliverySchedules,
} from "../drizzle/schema";

// ─── Sangrias items (from CSV, column 0) ─────────────────────────────────────
const SANGRIAS_ITEMS: string[] = [
  "SKIRT STEAK (INSIDE)", "BOLA DE RES", "PORK CUSHION", "GROUND BEEF",
  "CHICKEN FAJITAS", "Chorizo", "BACON", "CHICKEN FINGERS", "CRAB MEAT LATA",
  "SHRIMP JUMBO", "SHRIMP MINI", "CRAB, IMITATION", "MUSSELLS", "CLAMS",
  "COD FISH FILETS", "MILK", "CHICKEN BREAST", "RED SNAPPER", "SOUR CREAM",
  "QUESO FRESCO RALLADO", "QUESO MOZZERELLA", "QUESO DIP",
  "TORTILLA EXPRESS FOR TACOS", "TORTILLAS FOR ENCHILADAS",
  "TORTILLAS #12 JALAPENO", "TORTILLAS #10", "TORTILLAS #8", "TORTILLAS #6",
  "TORTILLAS CHIPS - CORN", "CASA SOLANA TORTILLAS (DUROS)", "AVOCADOS",
  "CARROTS", "CILANTRO", "CELERY", "ZUCCHINI YELLOW", "ONIONS YELLOW",
  "ONIONS RED", "TOMATOES RED", "WHOLE Peeled tomatoes", "TOMATOES GREEN",
  "CABBAGE", "PEPPERS GREEN", "PEPPERS RED", "PEPPERS YELLOW", "BROCCOLI",
  "PEPPERS JALAPENO", "PEPPERS HABANERO", "PEPPERS POBLANO", "LEMONS AMARILLO",
  "LIMES VERDE", "ORANGES", "LETTUCE SHREDDED", "LETTUCE SALAD/ROMANA",
  "SPINACH", "MUSHROOMS", "GARLIC MINCED", "GARLIC PEELED FRESH", "EGGS",
  "CHERRIES (WITH STEM)", "BROCCOLI SLAW", "PINA FRESCO", "GREEN BEANS",
  "CORN (ON COB)", "CORN (PIECES)", "VEGGIE MIX", "FRENCH FRIES",
  "BLACK BEANS", "MACARONI & CHEESE", "PEANET BUTTER", "GARLIC GRANULATED",
  "PEPPER BLACK", "PEPPER WHITE", "CUMIN", "OREGANO", "CHILI POWDER",
  "TACO SEASONING", "SEASONED SALT", "SALT (BULK)", "SALT (KOSHER)", "SUGAR",
  "CHICKEN BASE", "BAY LEAVES", "CLOSES", "PUMPKIN SEEDS", "PISTACHIO",
  "SPANISH PAPRIKA", "OJA DE ALUMINIO PARA TORTILLAS", "LECHE EVAPORADA",
  "GLOVES LATEX", "PORTION BAG SMALL", "PORTION BAG LARGE",
  "SANITIZER (DISHWASHER)", "SOAP PINK", "RINSE AGENT (DISHES)", "DEGREASER",
  "OVEN GRILL CLEANER", "BLEACH", "MAHI MAHI", "TORTILLA #14 HARINA",
  "TORTILLA #12 CHIPOTLE", "KETCHUP", "CORN STARCH", "KEYSTONE SANITIZER",
  "LIQUID RINSE ADDITIVE", "PLASTIC 12X2000", "TOMATOES CRUSHED #10",
  "TOMATO SAUCE #10", "TOMATOES DICED #10", "CACTUS SLICED #10",
  "JALAPENOS SLICED #10", "POTATOES", "OLIVES BLACK #10",
  "OLIVES GREEN (LARGE JAR)", "MUSHROOMS (BAR)", "PINEAPPLE CHUNKS #10",
  "LIME JUICE", "MAYONNAISE", "DRESSING RANCH", "CHIPOTLE CANS 12 OZ",
  "OIL (FRYER SHORTENING)", "BUTTER LIQUID", "RICE", "BEANS",
  "GUAJILLO PEPPERS", "CHILDE DE ARBOL", "CHILE ANCHO", "BRISKET",
  "ROMAINE ARTISAN", "FIBRA AZUL", "LENGUA", "SPRING MIX", "BANANA LEAF",
  "LIME AWAY", "EPAZOTE", "Moles doña maria", "LIME JUICE (2)", "EDIBLE ORCHIDS",
  "GARBAGE BAGS", "POWER WASH", "DELI PAPER", "WORCESTERSHIRE", "MINT",
  "TORTILLAS #14", "JABON PARA PLATOS", "ACHIOTE", "QUESO FRESCO ENTERO",
  "CARNE FALSA", "QUESO PARA DIP TRIO", "Pickling spice", "Shine",
  "Canela entera", "Arrachera carne asada", "Plastic food wrap 12\"",
  "Plastic food wrap 18\"", "Cooking spray grill", "Aluminum foil wrap",
  "Chocolate abuelita", "Leche condensada", "Pork shank", "Avocado pulp",
  "Beans Fresh", "Beef flavored base Sysco", "Ajonjolin",
  "Gochujang korean pepper sauce", "Satin shine", "Guantes L", "Guantes M",
  "Barbecue sauce", "Thyme leaves", "Liner trash 33x39", "Black pepper whole",
  "LIQUID DISH MACHINE DETERGENT",
];

// ─── Tipsy Taco items (from CSV, col0=vendorCode, col1=name) ─────────────────
const TIPSY_TACO_ITEMS: { code: string; name: string }[] = [
  { code: "S/R", name: "Ground beef" },
  { code: "S", name: "Birria (chuck roll)" },
  { code: "S", name: "Ribeye" },
  { code: "S", name: "Chorizo" },
  { code: "S", name: "Pork" },
  { code: "S", name: "Bacon" },
  { code: "S", name: "pork belly" },
  { code: "S", name: "Chicken Breast" },
  { code: "S", name: "Haddock" },
  { code: "S", name: "Shrimp 31/40" },
  { code: "", name: "Shrimp 16/20" },
  { code: "S", name: "Salmon" },
  { code: "S", name: "Scallops" },
  { code: "S", name: "Chicken Tenders" },
  { code: "S", name: "Carne - STK Tacos" },
  { code: "", name: "Chicken Wings" },
  { code: "", name: "Mahi Mahi" },
  { code: "", name: "Crab Meat" },
  { code: "S", name: "Maseca" },
  { code: "S", name: "Breakfast Potatoes" },
  { code: "R", name: "Raw Potatoes" },
  { code: "S", name: "Mac N Cheese" },
  { code: "G", name: "Corn" },
  { code: "S", name: "Eskites Dip" },
  { code: "S", name: "Fries" },
  { code: "", name: "White cheddar mac n cheese" },
  { code: "S/R", name: "Rice" },
  { code: "", name: "Wild Rice" },
  { code: "R", name: "Pinto Beans" },
  { code: "S", name: "Black Beans" },
  { code: "", name: "Texas Toast" },
  { code: "", name: "Sliders" },
  { code: "S", name: "Cheetos" },
  { code: "S", name: "Guajillo" },
  { code: "S", name: "Ancho" },
  { code: "S", name: "Arbol" },
  { code: "S", name: "Serrano" },
  { code: "S/G", name: "Tomatillo" },
  { code: "S", name: "Brussel Sprouts" },
  { code: "S/G", name: "Broccoli" },
  { code: "S", name: "Broccoli Slaw" },
  { code: "S", name: "Cauliflower" },
  { code: "STORE", name: "Epazote" },
  { code: "S", name: "Cilantro" },
  { code: "S/G/R", name: "Carrots" },
  { code: "R", name: "Yellow Squash" },
  { code: "", name: "Green Zucchini" },
  { code: "S/G", name: "Spinach" },
  { code: "S/G/R", name: "Lettuce" },
  { code: "S", name: "Tomato Sauce" },
  { code: "S", name: "Diced Tomatoes" },
  { code: "S/G/R", name: "Red Pepper" },
  { code: "S/G/R", name: "Green Pepper" },
  { code: "S/G/R", name: "Yellow Pepper" },
  { code: "G", name: "Poblano pepper" },
  { code: "S/R", name: "Portabella Mushrooms" },
  { code: "", name: "Oyster Mushrooms" },
  { code: "S", name: "Tomatoes" },
  { code: "S/R", name: "Avocados" },
  { code: "G", name: "Jalapenos" },
  { code: "S", name: "Nacho Jalapenos" },
  { code: "S/G", name: "Black Olives" },
  { code: "S/G/R", name: "Yellow Onion" },
  { code: "S/G/R", name: "Red Onion" },
  { code: "S/G/R", name: "Lemons AMARILLO" },
  { code: "S/G/R", name: "Limes VERDE" },
  { code: "S/G/R", name: "Oranges" },
  { code: "S/R", name: "Eggs" },
  { code: "G", name: "Vegetable Mix" },
  { code: "S", name: "Pineapple" },
  { code: "S", name: "Radish" },
  { code: "S", name: "Green Cabbage" },
  { code: "", name: "Red Cabbage" },
  { code: "", name: "Arugula" },
  { code: "S", name: "Ranch" },
  { code: "S", name: "Jerk Chicken" },
  { code: "S", name: "Buffalo" },
  { code: "S/G/R", name: "Caldo de Pollo" },
  { code: "S", name: "Beef Base" },
  { code: "S/G/R", name: "Baking Powder" },
  { code: "S", name: "Oil/Aceite" },
  { code: "G", name: "Tajin" },
  { code: "S", name: "Achiote" },
  { code: "G", name: "Salt" },
  { code: "G", name: "Pepper black 5lbs" },
  { code: "S", name: "Tempura" },
  { code: "G", name: "Garlic granulated" },
  { code: "G", name: "Garlic Minced" },
  { code: "S", name: "Whole Peeled Garlic" },
  { code: "S/G/R", name: "Lawrys Seasoned Salt" },
  { code: "S", name: "Sugar" },
  { code: "S", name: "Butter" },
  { code: "S", name: "Chipotle" },
  { code: "S", name: "Honey/Miel" },
  { code: "G", name: "Paprika" },
  { code: "S", name: "Apple Pie" },
  { code: "S", name: "Peach Cobbler" },
  { code: "S", name: "Blueberry" },
  { code: "", name: "Chili Powder" },
  { code: "G", name: "Lime Juice" },
  { code: "S", name: "Vinegar" },
  { code: "S", name: "Ketchup" },
  { code: "", name: "Soy Sauce" },
  { code: "", name: "Shredded Coconut" },
  { code: "S", name: "Mole" },
  { code: "S/G/R", name: "Corn Starch" },
  { code: "", name: "Cinnamon Entera" },
  { code: "", name: "Cinnamon Molida" },
  { code: "", name: "Horseradish" },
  { code: "", name: "Thyme Dry" },
  { code: "", name: "Whole Allspice" },
  { code: "", name: "Bay Leaves" },
  { code: "", name: "Blackened Redfish 5 pounds" },
  { code: "", name: "White Pepper 5pounds" },
  { code: "S/R", name: "Queso Fresco" },
  { code: "S", name: "Queso Chihuahua" },
  { code: "S", name: "Queso Dip" },
  { code: "S", name: "Mozzarella" },
  { code: "S", name: "Queso Oaxaca" },
  { code: "S", name: "Aged Cheddar Slices" },
  { code: "S", name: "Queso Cotija" },
  { code: "S", name: "Cheddar Cheese" },
  { code: "", name: "Sharp Cheddar Cheese" },
  { code: "", name: "Parmesan Cheese" },
  { code: "S", name: "Churros Vanilla" },
  { code: "S", name: "Churros Cajeta" },
  { code: "S", name: "Churros Oreo" },
  { code: "S", name: "Tortilla Taco Duro" },
  { code: "S/R", name: "Tortilla 6" },
  { code: "S/R", name: "Chips" },
  { code: "S", name: "Tortilla for Empanadas" },
  { code: "S/R", name: "8in Flour" },
  { code: "S/R", name: "12in Flour" },
  { code: "", name: "Pasta Fettucine" },
  { code: "", name: "Pasta Penne" },
  { code: "", name: "Pizza Flatbread" },
  { code: "S/R", name: "Bleach" },
  { code: "S", name: "Pot & Pan Detergent" },
  { code: "S", name: "Plastic 18\"" },
  { code: "S", name: "Plastic 12\"" },
  { code: "S", name: "Deli Paper" },
  { code: "", name: "Gloves XL" },
  { code: "S", name: "Gloves GRANDE" },
  { code: "S", name: "Gloves MEDIANO" },
  { code: "", name: "Gloves SMALL" },
  { code: "S", name: "Garbage Bags" },
  { code: "S", name: "Portion Bags Small" },
  { code: "", name: "Portion Bags Large" },
  { code: "S", name: "Oven Grill" },
  { code: "S", name: "Foil" },
  { code: "", name: "Foil Sheets" },
  { code: "S", name: "Sponges heavy duty" },
  { code: "S", name: "Steel Wool" },
  { code: "S", name: "Satin Shine" },
  { code: "", name: "Grill Cooking Spray" },
  { code: "", name: "Plastic Aprons" },
  { code: "S", name: "Milk" },
  { code: "S", name: "Mayonaise" },
  { code: "S", name: "Media Crema" },
  { code: "S", name: "Sour Cream" },
  { code: "", name: "Heavy Whipping Cream" },
  { code: "", name: "Half & Half" },
  { code: "", name: "Evaporated Milk" },
  { code: "", name: "Condensed milk" },
  { code: "", name: "Butter Unsalted" },
  { code: "", name: "All purpose flour" },
  { code: "", name: "Mango chunk frozen" },
  { code: "", name: "Coconut" },
  { code: "", name: "Won ton" },
  { code: "", name: "Black Beans Cooked" },
  { code: "", name: "Waffle batter" },
  { code: "", name: "Spring mix" },
  { code: "", name: "Brisket" },
  { code: "", name: "Chil crisp" },
  { code: "", name: "Corn syrup" },
  { code: "", name: "Nori furikake seaweed" },
  { code: "", name: "Beef knuckle" },
  { code: "", name: "Hairnets" },
  { code: "", name: "Ground cumin" },
  { code: "", name: "Oregano grande" },
  { code: "", name: "Romero" },
  { code: "", name: "Comino entero 4pounds" },
  { code: "", name: "Whole cloves" },
  { code: "", name: "Avocado Pulp" },
  { code: "", name: "Boosts Blanca's 33 gal." },
  { code: "", name: "Peanut butter" },
  { code: "", name: "Peanut butter crunchy" },
  { code: "", name: "Black garlic shoyu" },
  { code: "", name: "Asparagus" },
  { code: "", name: "Sesame seeds" },
  { code: "", name: "Cream Cheese" },
];

// ─── Vendor code → vendor code mapping ───────────────────────────────────────
const VENDOR_CODE_MAP: Record<string, string[]> = {
  S: ["S"],
  R: ["R"],
  G: ["G"],
  M: ["M"],
  "S/R": ["S", "R"],
  "S/G": ["S", "G"],
  "S/G/R": ["S", "G", "R"],
  "G/R": ["G", "R"],
  STORE: [],
  "": [],
};

export async function runSeed(db: ReturnType<typeof drizzle>) {
  console.log("[Seed] Starting seed...");

  // 1. Restaurants
  await db.insert(restaurants).ignore().values([
    { slug: "sangrias", name: "Sangrias" },
    { slug: "tipsy-taco", name: "Tipsy Taco" },
  ]);

  const [sangrias] = await db.select().from(restaurants).where(
    // @ts-ignore
    (t: any) => t.slug.eq ? t.slug.eq("sangrias") : undefined
  ).limit(1).catch(() => []);

  const allRestaurants = await db.select().from(restaurants);
  const sangriasRow = allRestaurants.find((r) => r.slug === "sangrias")!;
  const tipsyTacoRow = allRestaurants.find((r) => r.slug === "tipsy-taco")!;

  // 2. Vendors
  await db.insert(vendors).ignore().values([
    { code: "S", name: "Sysco", shortName: "Sysco", minOrderAmount: "250.00" },
    { code: "R", name: "Performance Food Service (PFG)", shortName: "PFG/Reinhart", minOrderAmount: "200.00" },
    { code: "G", name: "Greco and Sons", shortName: "Greco", minOrderAmount: "150.00" },
    { code: "M", name: "Martin Brothers", shortName: "Martin Bros", minOrderAmount: "100.00" },
    { code: "X", name: "Misc Vendor", shortName: "Misc", minOrderAmount: "0.00" },
  ]);

  const allVendors = await db.select().from(vendors);
  const vendorByCode = Object.fromEntries(allVendors.map((v) => [v.code, v]));

  // 3. Sangrias items
  const existingSangriasItems = await db.select().from(items);
  const hasSangrias = existingSangriasItems.some((i) => i.restaurantId === sangriasRow.id);

  if (!hasSangrias) {
    for (let i = 0; i < SANGRIAS_ITEMS.length; i++) {
      const name = SANGRIAS_ITEMS[i];
      if (!name) continue;
      await db.insert(items).values({
        restaurantId: sangriasRow.id,
        name,
        sortOrder: i,
        isActive: true,
      });
    }
    console.log(`[Seed] Inserted ${SANGRIAS_ITEMS.length} Sangrias items`);
  }

  // 4. Tipsy Taco items
  const hasTipsyTaco = existingSangriasItems.some((i) => i.restaurantId === tipsyTacoRow.id);

  if (!hasTipsyTaco) {
    for (let i = 0; i < TIPSY_TACO_ITEMS.length; i++) {
      const entry = TIPSY_TACO_ITEMS[i];
      if (!entry?.name) continue;
      const [inserted] = await db.insert(items).values({
        restaurantId: tipsyTacoRow.id,
        name: entry.name,
        sortOrder: i,
        isActive: true,
      }).$returningId();

      // Insert vendor preferences
      const vendorCodes = VENDOR_CODE_MAP[entry.code] ?? [];
      for (let j = 0; j < vendorCodes.length; j++) {
        const vc = vendorCodes[j];
        const vendor = vendorByCode[vc!];
        if (vendor && inserted?.id) {
          await db.insert(itemVendorPreferences).values({
            itemId: inserted.id,
            vendorId: vendor.id,
            isPrimary: j === 0,
          });
        }
      }
    }
    console.log(`[Seed] Inserted ${TIPSY_TACO_ITEMS.length} Tipsy Taco items`);
  }

  // 5. Delivery schedules
  const existingSchedules = await db.select().from(vendorDeliverySchedules);
  if (existingSchedules.length === 0) {
    const schedules = [
      // Sangrias: Sysco, PFG, Greco — Sun→Mon and Wed→Thu
      ...["S", "R", "G"].flatMap((code) => [
        { restaurantId: sangriasRow.id, vendorId: vendorByCode[code]!.id, orderDay: "sunday" as const, deliveryDay: "monday" as const, windowLabel: "sun-mon" },
        { restaurantId: sangriasRow.id, vendorId: vendorByCode[code]!.id, orderDay: "wednesday" as const, deliveryDay: "thursday" as const, windowLabel: "wed-thu" },
      ]),
      // Sangrias: Martin Brothers — Tue→Wed
      { restaurantId: sangriasRow.id, vendorId: vendorByCode["M"]!.id, orderDay: "tuesday" as const, deliveryDay: "wednesday" as const, windowLabel: "tue-wed" },
      // Tipsy Taco: Sysco, PFG, Greco — Mon→Tue and Thu→Fri
      ...["S", "R", "G"].flatMap((code) => [
        { restaurantId: tipsyTacoRow.id, vendorId: vendorByCode[code]!.id, orderDay: "monday" as const, deliveryDay: "tuesday" as const, windowLabel: "mon-tue" },
        { restaurantId: tipsyTacoRow.id, vendorId: vendorByCode[code]!.id, orderDay: "thursday" as const, deliveryDay: "friday" as const, windowLabel: "thu-fri" },
      ]),
      // Tipsy Taco: Martin Brothers — Tue→Wed
      { restaurantId: tipsyTacoRow.id, vendorId: vendorByCode["M"]!.id, orderDay: "tuesday" as const, deliveryDay: "wednesday" as const, windowLabel: "tue-wed" },
    ];

    for (const s of schedules) {
      await db.insert(vendorDeliverySchedules).values(s);
    }
    console.log(`[Seed] Inserted ${schedules.length} delivery schedules`);
  }

  console.log("[Seed] Done.");
}

// Standalone runner — only executes when called directly
if (process.argv[1]?.endsWith("seed.ts") || process.argv[1]?.endsWith("seed.js")) {
  void (async () => {
    const conn = await mysql.createConnection(process.env.DATABASE_URL!);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db = drizzle(conn as any);
    await runSeed(db);
    await conn.end();
    process.exit(0);
  })();
}
