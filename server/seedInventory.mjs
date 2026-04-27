import mysql from "mysql2/promise";

const conn = await mysql.createConnection(process.env.DATABASE_URL);

// Check if we already have inventory items
const [cnt] = await conn.query("SELECT COUNT(*) as cnt FROM inventory_items");
if (cnt[0].cnt > 0) {
  console.log(`Already have ${cnt[0].cnt} inventory items. Skipping seed.`);
  await conn.end();
  process.exit(0);
}

// ─── Sangrias Inventory ───────────────────────────────────────────────────
const sangriasItems = [
  // Food - Proteins
  { name: "Chicken Breast", category: "Food", subcategory: "Proteins", parLevel: 40, reorderPoint: 15, unit: "lbs", vendor: "Sysco" },
  { name: "Ground Beef", category: "Food", subcategory: "Proteins", parLevel: 30, reorderPoint: 10, unit: "lbs", vendor: "Sysco" },
  { name: "Skirt Steak", category: "Food", subcategory: "Proteins", parLevel: 25, reorderPoint: 10, unit: "lbs", vendor: "Sysco" },
  { name: "Shrimp 16/20", category: "Food", subcategory: "Proteins", parLevel: 20, reorderPoint: 8, unit: "lbs", vendor: "Sysco" },
  { name: "Pork Carnitas", category: "Food", subcategory: "Proteins", parLevel: 25, reorderPoint: 10, unit: "lbs", vendor: "Sysco" },
  { name: "Chorizo", category: "Food", subcategory: "Proteins", parLevel: 15, reorderPoint: 5, unit: "lbs", vendor: "Sysco" },
  { name: "Fish (Cod)", category: "Food", subcategory: "Proteins", parLevel: 15, reorderPoint: 5, unit: "lbs", vendor: "PFG" },
  // Food - Produce
  { name: "Avocados", category: "Food", subcategory: "Produce", parLevel: 60, reorderPoint: 20, unit: "each", vendor: "Sysco" },
  { name: "Limes", category: "Food", subcategory: "Produce", parLevel: 100, reorderPoint: 30, unit: "each", vendor: "Sysco" },
  { name: "Lemons", category: "Food", subcategory: "Produce", parLevel: 50, reorderPoint: 15, unit: "each", vendor: "Sysco" },
  { name: "Tomatoes", category: "Food", subcategory: "Produce", parLevel: 30, reorderPoint: 10, unit: "lbs", vendor: "Sysco" },
  { name: "Onions (Yellow)", category: "Food", subcategory: "Produce", parLevel: 25, reorderPoint: 10, unit: "lbs", vendor: "Sysco" },
  { name: "Onions (Red)", category: "Food", subcategory: "Produce", parLevel: 15, reorderPoint: 5, unit: "lbs", vendor: "Sysco" },
  { name: "Cilantro", category: "Food", subcategory: "Produce", parLevel: 10, reorderPoint: 3, unit: "bunches", vendor: "Sysco" },
  { name: "Jalapeños", category: "Food", subcategory: "Produce", parLevel: 10, reorderPoint: 3, unit: "lbs", vendor: "Sysco" },
  { name: "Serrano Peppers", category: "Food", subcategory: "Produce", parLevel: 5, reorderPoint: 2, unit: "lbs", vendor: "Sysco" },
  { name: "Lettuce (Romaine)", category: "Food", subcategory: "Produce", parLevel: 10, reorderPoint: 3, unit: "heads", vendor: "Sysco" },
  { name: "Cabbage (Green)", category: "Food", subcategory: "Produce", parLevel: 5, reorderPoint: 2, unit: "heads", vendor: "Sysco" },
  // Dry Goods
  { name: "Flour Tortillas 10\"", category: "Dry Goods", subcategory: "Tortillas", parLevel: 20, reorderPoint: 8, unit: "packs", vendor: "Sysco" },
  { name: "Corn Tortillas 6\"", category: "Dry Goods", subcategory: "Tortillas", parLevel: 20, reorderPoint: 8, unit: "packs", vendor: "Sysco" },
  { name: "Taco Shells (Hard)", category: "Dry Goods", subcategory: "Tortillas", parLevel: 10, reorderPoint: 4, unit: "packs", vendor: "Sysco" },
  { name: "Rice (Long Grain)", category: "Dry Goods", subcategory: "Grains", parLevel: 50, reorderPoint: 15, unit: "lbs", vendor: "Sysco" },
  { name: "Black Beans (Canned)", category: "Dry Goods", subcategory: "Canned", parLevel: 24, reorderPoint: 8, unit: "cans", vendor: "Sysco" },
  { name: "Refried Beans (Canned)", category: "Dry Goods", subcategory: "Canned", parLevel: 24, reorderPoint: 8, unit: "cans", vendor: "Sysco" },
  { name: "Tortilla Chips", category: "Dry Goods", subcategory: "Snacks", parLevel: 15, reorderPoint: 5, unit: "bags", vendor: "Sysco" },
  { name: "Cooking Oil (Vegetable)", category: "Dry Goods", subcategory: "Oils", parLevel: 6, reorderPoint: 2, unit: "gallons", vendor: "Sysco" },
  { name: "Salsa Verde (Canned)", category: "Dry Goods", subcategory: "Sauces", parLevel: 12, reorderPoint: 4, unit: "cans", vendor: "Sysco" },
  { name: "Chipotle in Adobo", category: "Dry Goods", subcategory: "Sauces", parLevel: 12, reorderPoint: 4, unit: "cans", vendor: "Sysco" },
  { name: "Sour Cream", category: "Dry Goods", subcategory: "Dairy", parLevel: 10, reorderPoint: 3, unit: "containers", vendor: "Sysco" },
  { name: "Shredded Cheese (Mexican Blend)", category: "Dry Goods", subcategory: "Dairy", parLevel: 15, reorderPoint: 5, unit: "lbs", vendor: "Sysco" },
  // Liquor (Monday order day)
  { name: "House Tequila Blanco", category: "Liquor", subcategory: "Tequila", parLevel: 6, reorderPoint: 2, unit: "bottles", vendor: "Liquor Distributor" },
  { name: "House Tequila Reposado", category: "Liquor", subcategory: "Tequila", parLevel: 4, reorderPoint: 2, unit: "bottles", vendor: "Liquor Distributor" },
  { name: "Premium Tequila (Patron)", category: "Liquor", subcategory: "Tequila", parLevel: 3, reorderPoint: 1, unit: "bottles", vendor: "Liquor Distributor" },
  { name: "Premium Tequila (Don Julio)", category: "Liquor", subcategory: "Tequila", parLevel: 3, reorderPoint: 1, unit: "bottles", vendor: "Liquor Distributor" },
  { name: "Triple Sec", category: "Liquor", subcategory: "Liqueur", parLevel: 4, reorderPoint: 2, unit: "bottles", vendor: "Liquor Distributor" },
  { name: "Grand Marnier", category: "Liquor", subcategory: "Liqueur", parLevel: 3, reorderPoint: 1, unit: "bottles", vendor: "Liquor Distributor" },
  { name: "Mezcal (House)", category: "Liquor", subcategory: "Mezcal", parLevel: 2, reorderPoint: 1, unit: "bottles", vendor: "Liquor Distributor" },
  { name: "Kahlúa", category: "Liquor", subcategory: "Liqueur", parLevel: 2, reorderPoint: 1, unit: "bottles", vendor: "Liquor Distributor" },
  // Beer
  { name: "Modelo Especial (Draft)", category: "Beer", subcategory: "Draft", parLevel: 4, reorderPoint: 2, unit: "kegs", vendor: "Beer Distributor" },
  { name: "Corona Extra (Bottles)", category: "Beer", subcategory: "Bottles", parLevel: 4, reorderPoint: 2, unit: "cases", vendor: "Beer Distributor" },
  { name: "Dos Equis Lager (Bottles)", category: "Beer", subcategory: "Bottles", parLevel: 3, reorderPoint: 1, unit: "cases", vendor: "Beer Distributor" },
  { name: "Pacifico (Bottles)", category: "Beer", subcategory: "Bottles", parLevel: 3, reorderPoint: 1, unit: "cases", vendor: "Beer Distributor" },
  { name: "Modelo Negra (Bottles)", category: "Beer", subcategory: "Bottles", parLevel: 2, reorderPoint: 1, unit: "cases", vendor: "Beer Distributor" },
  { name: "Michelob Ultra (Bottles)", category: "Beer", subcategory: "Bottles", parLevel: 2, reorderPoint: 1, unit: "cases", vendor: "Beer Distributor" },
  // Cocktail Ingredients
  { name: "Lime Juice (Fresh)", category: "Cocktail Ingredients", subcategory: "Juices", parLevel: 8, reorderPoint: 3, unit: "quarts", vendor: "Sysco" },
  { name: "Agave Nectar", category: "Cocktail Ingredients", subcategory: "Sweeteners", parLevel: 6, reorderPoint: 2, unit: "bottles", vendor: "Sysco" },
  { name: "Simple Syrup", category: "Cocktail Ingredients", subcategory: "Sweeteners", parLevel: 4, reorderPoint: 2, unit: "bottles", vendor: "Sysco" },
  { name: "Margarita Salt", category: "Cocktail Ingredients", subcategory: "Garnish", parLevel: 4, reorderPoint: 1, unit: "containers", vendor: "Sysco" },
  { name: "Tajín", category: "Cocktail Ingredients", subcategory: "Garnish", parLevel: 4, reorderPoint: 1, unit: "bottles", vendor: "Sysco" },
  { name: "Grapefruit Juice", category: "Cocktail Ingredients", subcategory: "Juices", parLevel: 4, reorderPoint: 2, unit: "quarts", vendor: "Sysco" },
  { name: "Orange Juice", category: "Cocktail Ingredients", subcategory: "Juices", parLevel: 4, reorderPoint: 2, unit: "gallons", vendor: "Sysco" },
  { name: "Strawberry Purée", category: "Cocktail Ingredients", subcategory: "Purées", parLevel: 4, reorderPoint: 2, unit: "bottles", vendor: "Sysco" },
  { name: "Mango Purée", category: "Cocktail Ingredients", subcategory: "Purées", parLevel: 4, reorderPoint: 2, unit: "bottles", vendor: "Sysco" },
];

// ─── Tipsy Taco Inventory ─────────────────────────────────────────────────
const tipsyItems = [
  // Food - Proteins
  { name: "Chicken Breast", category: "Food", subcategory: "Proteins", parLevel: 35, reorderPoint: 12, unit: "lbs", vendor: "PFG" },
  { name: "Ground Beef", category: "Food", subcategory: "Proteins", parLevel: 25, reorderPoint: 8, unit: "lbs", vendor: "PFG" },
  { name: "Al Pastor Pork", category: "Food", subcategory: "Proteins", parLevel: 20, reorderPoint: 8, unit: "lbs", vendor: "PFG" },
  { name: "Shrimp 16/20", category: "Food", subcategory: "Proteins", parLevel: 15, reorderPoint: 5, unit: "lbs", vendor: "PFG" },
  { name: "Carne Asada", category: "Food", subcategory: "Proteins", parLevel: 20, reorderPoint: 8, unit: "lbs", vendor: "PFG" },
  { name: "Fish (Mahi)", category: "Food", subcategory: "Proteins", parLevel: 10, reorderPoint: 4, unit: "lbs", vendor: "PFG" },
  // Food - Produce
  { name: "Avocados", category: "Food", subcategory: "Produce", parLevel: 50, reorderPoint: 15, unit: "each", vendor: "PFG" },
  { name: "Limes", category: "Food", subcategory: "Produce", parLevel: 80, reorderPoint: 25, unit: "each", vendor: "PFG" },
  { name: "Tomatoes", category: "Food", subcategory: "Produce", parLevel: 25, reorderPoint: 8, unit: "lbs", vendor: "PFG" },
  { name: "Onions (Yellow)", category: "Food", subcategory: "Produce", parLevel: 20, reorderPoint: 8, unit: "lbs", vendor: "PFG" },
  { name: "Cilantro", category: "Food", subcategory: "Produce", parLevel: 8, reorderPoint: 3, unit: "bunches", vendor: "PFG" },
  { name: "Jalapeños", category: "Food", subcategory: "Produce", parLevel: 8, reorderPoint: 3, unit: "lbs", vendor: "PFG" },
  { name: "Pineapple", category: "Food", subcategory: "Produce", parLevel: 6, reorderPoint: 2, unit: "each", vendor: "PFG" },
  // Dry Goods
  { name: "Flour Tortillas 10\"", category: "Dry Goods", subcategory: "Tortillas", parLevel: 15, reorderPoint: 6, unit: "packs", vendor: "PFG" },
  { name: "Corn Tortillas 6\"", category: "Dry Goods", subcategory: "Tortillas", parLevel: 15, reorderPoint: 6, unit: "packs", vendor: "PFG" },
  { name: "Rice (Long Grain)", category: "Dry Goods", subcategory: "Grains", parLevel: 40, reorderPoint: 12, unit: "lbs", vendor: "PFG" },
  { name: "Black Beans (Canned)", category: "Dry Goods", subcategory: "Canned", parLevel: 20, reorderPoint: 6, unit: "cans", vendor: "PFG" },
  { name: "Tortilla Chips", category: "Dry Goods", subcategory: "Snacks", parLevel: 12, reorderPoint: 4, unit: "bags", vendor: "PFG" },
  { name: "Cooking Oil", category: "Dry Goods", subcategory: "Oils", parLevel: 5, reorderPoint: 2, unit: "gallons", vendor: "PFG" },
  // Liquor (Monday order day)
  { name: "House Tequila Blanco", category: "Liquor", subcategory: "Tequila", parLevel: 8, reorderPoint: 3, unit: "bottles", vendor: "Liquor Distributor" },
  { name: "House Tequila Reposado", category: "Liquor", subcategory: "Tequila", parLevel: 5, reorderPoint: 2, unit: "bottles", vendor: "Liquor Distributor" },
  { name: "Premium Tequila (Casamigos)", category: "Liquor", subcategory: "Tequila", parLevel: 3, reorderPoint: 1, unit: "bottles", vendor: "Liquor Distributor" },
  { name: "Mezcal (House)", category: "Liquor", subcategory: "Mezcal", parLevel: 3, reorderPoint: 1, unit: "bottles", vendor: "Liquor Distributor" },
  { name: "Triple Sec", category: "Liquor", subcategory: "Liqueur", parLevel: 4, reorderPoint: 2, unit: "bottles", vendor: "Liquor Distributor" },
  { name: "Cointreau", category: "Liquor", subcategory: "Liqueur", parLevel: 2, reorderPoint: 1, unit: "bottles", vendor: "Liquor Distributor" },
  { name: "Chambord", category: "Liquor", subcategory: "Liqueur", parLevel: 2, reorderPoint: 1, unit: "bottles", vendor: "Liquor Distributor" },
  // Beer
  { name: "Modelo Especial (Draft)", category: "Beer", subcategory: "Draft", parLevel: 3, reorderPoint: 1, unit: "kegs", vendor: "Beer Distributor" },
  { name: "Corona Extra (Bottles)", category: "Beer", subcategory: "Bottles", parLevel: 3, reorderPoint: 1, unit: "cases", vendor: "Beer Distributor" },
  { name: "Dos Equis (Bottles)", category: "Beer", subcategory: "Bottles", parLevel: 2, reorderPoint: 1, unit: "cases", vendor: "Beer Distributor" },
  { name: "Tecate (Cans)", category: "Beer", subcategory: "Cans", parLevel: 2, reorderPoint: 1, unit: "cases", vendor: "Beer Distributor" },
  // Cocktail Ingredients
  { name: "Lime Juice (Fresh)", category: "Cocktail Ingredients", subcategory: "Juices", parLevel: 6, reorderPoint: 2, unit: "quarts", vendor: "PFG" },
  { name: "Agave Nectar", category: "Cocktail Ingredients", subcategory: "Sweeteners", parLevel: 4, reorderPoint: 2, unit: "bottles", vendor: "PFG" },
  { name: "Tajín", category: "Cocktail Ingredients", subcategory: "Garnish", parLevel: 3, reorderPoint: 1, unit: "bottles", vendor: "PFG" },
  { name: "Pineapple Juice", category: "Cocktail Ingredients", subcategory: "Juices", parLevel: 4, reorderPoint: 2, unit: "cans", vendor: "PFG" },
  { name: "Coconut Cream", category: "Cocktail Ingredients", subcategory: "Mixers", parLevel: 3, reorderPoint: 1, unit: "cans", vendor: "PFG" },
];

// Insert Sangrias items
for (const item of sangriasItems) {
  await conn.query(
    `INSERT INTO inventory_items (restaurantSlug, name, category, parLevel, reorderPoint, unitOfMeasure, preferredVendor, isActive)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
    ["sangrias", item.name, item.category, item.parLevel, item.reorderPoint, item.unit, item.vendor]
  );
}
console.log(`Seeded ${sangriasItems.length} inventory items for Sangrias`);

// Insert Tipsy Taco items
for (const item of tipsyItems) {
  await conn.query(
    `INSERT INTO inventory_items (restaurantSlug, name, category, parLevel, reorderPoint, unitOfMeasure, preferredVendor, isActive)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
    ["tipsy-taco", item.name, item.category, item.parLevel, item.reorderPoint, item.unit, item.vendor]
  );
}
console.log(`Seeded ${tipsyItems.length} inventory items for Tipsy Taco`);

console.log("\nDone seeding inventory data!");
await conn.end();
