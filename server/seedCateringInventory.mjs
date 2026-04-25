import mysql from "mysql2/promise";
import * as dotenv from "dotenv";
dotenv.config();

const conn = await mysql.createConnection(process.env.DATABASE_URL);

// Check if items already exist
const [existing] = await conn.execute("SELECT COUNT(*) as cnt FROM catering_inventory WHERE restaurantSlug = 'sangrias'");
if (existing[0].cnt > 0) {
  console.log(`Already seeded: ${existing[0].cnt} items found. Skipping.`);
  await conn.end();
  process.exit(0);
}

const items = [
  // === TACO BAR ===
  { category: "Taco Bar", name: "Hard Taco Shells", unit: "shells", parLevel: 100, notes: "For taco bar" },
  { category: "Taco Bar", name: "Soft Flour Tortillas", unit: "tortillas", parLevel: 100, notes: "For taco bar" },
  { category: "Taco Bar", name: "Tortilla Chips", unit: "lbs", parLevel: 5, notes: "For taco bar and dips" },
  { category: "Taco Bar", name: "Ground Beef", unit: "lbs", parLevel: 10, notes: "Taco bar protein" },
  { category: "Taco Bar", name: "Pulled Chicken", unit: "lbs", parLevel: 10, notes: "Taco bar protein" },
  { category: "Taco Bar", name: "Sour Cream", unit: "lbs", parLevel: 3, notes: "Taco bar topping" },
  { category: "Taco Bar", name: "Guacamole", unit: "lbs", parLevel: 3, notes: "Taco bar topping" },
  { category: "Taco Bar", name: "Pico De Gallo", unit: "lbs", parLevel: 3, notes: "Taco bar topping" },
  { category: "Taco Bar", name: "Shredded Lettuce", unit: "lbs", parLevel: 2, notes: "Taco bar topping" },
  { category: "Taco Bar", name: "Shredded Cheese", unit: "lbs", parLevel: 3, notes: "Taco bar topping" },
  { category: "Taco Bar", name: "Salsa", unit: "lbs", parLevel: 3, notes: "Taco bar topping" },
  { category: "Taco Bar", name: "Black Olives", unit: "lbs", parLevel: 1, notes: "Taco bar topping" },
  { category: "Taco Bar", name: "Jalapeños", unit: "lbs", parLevel: 1, notes: "Taco bar topping" },

  // === FAJITA BAR ===
  { category: "Fajita Bar", name: "Soft Corn Tortillas", unit: "tortillas", parLevel: 100, notes: "For fajita bar" },
  { category: "Fajita Bar", name: "Soft Flour Tortillas (Fajita)", unit: "tortillas", parLevel: 100, notes: "For fajita bar" },
  { category: "Fajita Bar", name: "Chicken Fajitas", unit: "lbs", parLevel: 10, notes: "Fajita bar protein" },
  { category: "Fajita Bar", name: "Steak Fajitas", unit: "lbs", parLevel: 10, notes: "Fajita bar protein" },
  { category: "Fajita Bar", name: "Mexican Rice (Fajita)", unit: "lbs", parLevel: 5, notes: "Fajita bar side" },
  { category: "Fajita Bar", name: "Beans (Fajita)", unit: "lbs", parLevel: 5, notes: "Fajita bar side" },

  // === BOX LUNCH ===
  { category: "Box Lunch", name: "Chicken (Box Lunch)", unit: "lbs", parLevel: 10, notes: "Box lunch protein" },
  { category: "Box Lunch", name: "Pork (Box Lunch)", unit: "lbs", parLevel: 10, notes: "Box lunch protein" },
  { category: "Box Lunch", name: "Steak (Box Lunch)", unit: "lbs", parLevel: 10, notes: "Box lunch protein" },
  { category: "Box Lunch", name: "Cilantro", unit: "bunches", parLevel: 5, notes: "Taco garnish" },
  { category: "Box Lunch", name: "White Onion", unit: "lbs", parLevel: 3, notes: "Taco garnish" },
  { category: "Box Lunch", name: "Avocado", unit: "each", parLevel: 20, notes: "Taco garnish" },
  { category: "Box Lunch", name: "Refried Beans", unit: "lbs", parLevel: 5, notes: "Torta filling" },
  { category: "Box Lunch", name: "Tomato", unit: "lbs", parLevel: 3, notes: "Torta filling" },
  { category: "Box Lunch", name: "Mayonnaise", unit: "lbs", parLevel: 2, notes: "Torta spread" },
  { category: "Box Lunch", name: "Mexican Rice (Bowl)", unit: "lbs", parLevel: 5, notes: "Burrito bowl base" },
  { category: "Box Lunch", name: "Bean Dip", unit: "pints", parLevel: 5, notes: "Burrito bowl option" },
  { category: "Box Lunch", name: "Torta Rolls", unit: "each", parLevel: 30, notes: "Torta bread" },

  // === SIDES ===
  { category: "Sides", name: "Mexican Rice", unit: "lbs", parLevel: 10, notes: "Small feeds 13-15, Large feeds 28-30" },
  { category: "Sides", name: "Beans", unit: "lbs", parLevel: 10, notes: "Small feeds 13-15, Large feeds 28-30" },
  { category: "Sides", name: "Poblano Rice", unit: "lbs", parLevel: 5, notes: "Small feeds 13-15, Large feeds 28-30" },
  { category: "Sides", name: "Tequila Vegetables", unit: "lbs", parLevel: 5, notes: "Small feeds 13-15, Large feeds 28-30" },
  { category: "Sides", name: "Black Beans", unit: "lbs", parLevel: 5, notes: "Small feeds 13-15, Large feeds 28-30" },
  { category: "Sides", name: "Carrot Salad", unit: "lbs", parLevel: 5, notes: "Small feeds 13-15, Large feeds 28-30" },
  { category: "Sides", name: "Cactus Salad", unit: "lbs", parLevel: 5, notes: "Small feeds 13-15, Large feeds 28-30" },
  { category: "Sides", name: "Papas Con Chorizo", unit: "lbs", parLevel: 5, notes: "Small feeds 13-15, Large feeds 28-30" },
  { category: "Sides", name: "Tropical Rice", unit: "lbs", parLevel: 5, notes: "Small feeds 13-15, Large feeds 28-30" },

  // === DIPS ===
  { category: "Dips", name: "Street Corn Dip", unit: "pints", parLevel: 5, notes: "$14/pint, feeds 4-5, includes chips" },
  { category: "Dips", name: "Queso Dip", unit: "pints", parLevel: 5, notes: "$13/pint, feeds 4-5, includes chips" },
  { category: "Dips", name: "Salsa (Dip)", unit: "pints", parLevel: 5, notes: "$5.50/pint, feeds 4-5, includes chips" },
  { category: "Dips", name: "Bean Dip (Pint)", unit: "pints", parLevel: 5, notes: "$6/pint, feeds 4-5, includes chips" },

  // === ADD-ONS ===
  { category: "Add-ons", name: "Queso (Add-on)", unit: "lbs", parLevel: 5, notes: "+$1/person for taco bar, +$1/person for fajita bar" },
  { category: "Add-ons", name: "Rice & Beans (Add-on)", unit: "lbs", parLevel: 5, notes: "+$1.50/person for taco bar" },

  // === SUPPLIES ===
  { category: "Supplies", name: "Plates", unit: "each", parLevel: 200, notes: "$0.25/person" },
  { category: "Supplies", name: "Napkins", unit: "each", parLevel: 400, notes: "$0.25/person (bundled)" },
  { category: "Supplies", name: "Silverware Sets", unit: "sets", parLevel: 200, notes: "$0.25/person (bundled)" },
  { category: "Supplies", name: "Serving Utensils", unit: "sets", parLevel: 10, notes: "$5 flat fee, pickup only" },
  { category: "Supplies", name: "Chafing Dishes", unit: "each", parLevel: 10, notes: "For keeping food warm" },
  { category: "Supplies", name: "Sterno Fuel Cans", unit: "each", parLevel: 20, notes: "For chafing dishes" },
  { category: "Supplies", name: "Serving Spoons", unit: "each", parLevel: 20, notes: "Serving utensils" },
  { category: "Supplies", name: "Tongs", unit: "each", parLevel: 10, notes: "Serving utensils" },
  { category: "Supplies", name: "Aluminum Pans (Full)", unit: "each", parLevel: 20, notes: "For transporting food" },
  { category: "Supplies", name: "Aluminum Pans (Half)", unit: "each", parLevel: 20, notes: "For transporting food" },
  { category: "Supplies", name: "Plastic Wrap", unit: "rolls", parLevel: 3, notes: "For covering pans" },
  { category: "Supplies", name: "Foil", unit: "rolls", parLevel: 3, notes: "For covering pans" },
  { category: "Supplies", name: "Gloves (Disposable)", unit: "boxes", parLevel: 5, notes: "Food handling" },
  { category: "Supplies", name: "Coolers", unit: "each", parLevel: 3, notes: "For cold items during transport" },
  { category: "Supplies", name: "Ice", unit: "lbs", parLevel: 20, notes: "For coolers" },
];

for (const item of items) {
  await conn.execute(
    `INSERT INTO catering_inventory (restaurantSlug, category, name, unit, currentQty, parLevel, notes, isActive, sortOrder, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, 0, ?, ?, 1, 0, NOW(), NOW())`,
    ["sangrias", item.category, item.name, item.unit, item.parLevel, item.notes ?? null]
  );
}

console.log(`Seeded ${items.length} catering inventory items for Sangrias.`);
await conn.end();
process.exit(0);
