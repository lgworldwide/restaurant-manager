import mysql from "mysql2/promise";

const conn = await mysql.createConnection(process.env.DATABASE_URL);

// Sangrias = restaurant id 1
const SANGRIAS_ID = 1;

// Check if Sangrias already has bar items
const [existing] = await conn.query("SELECT COUNT(*) as cnt FROM bar_items WHERE restaurantId = ?", [SANGRIAS_ID]);
if (existing[0].cnt > 0) {
  console.log(`Sangrias already has ${existing[0].cnt} bar items. Skipping seed.`);
  await conn.end();
  process.exit(0);
}

console.log("Seeding Sangrias bar items...");

// ─── Sangrias Margarita Menu & Tequilas ───────────────────────────────────
const barItems = [
  // House Tequilas
  { brand: "Exotico", name: "Blanco", spiritType: "Tequila", category: "Blanco", salePrice: "8.00", sortOrder: 1 },
  { brand: "Exotico", name: "Reposado", spiritType: "Tequila", category: "Reposado", salePrice: "8.00", sortOrder: 2 },
  { brand: "Lunazul", name: "Blanco", spiritType: "Tequila", category: "Blanco", salePrice: "9.00", sortOrder: 3 },
  { brand: "Lunazul", name: "Reposado", spiritType: "Tequila", category: "Reposado", salePrice: "9.00", sortOrder: 4 },
  { brand: "Espolòn", name: "Blanco", spiritType: "Tequila", category: "Blanco", salePrice: "10.00", sortOrder: 5 },
  { brand: "Espolòn", name: "Reposado", spiritType: "Tequila", category: "Reposado", salePrice: "10.00", sortOrder: 6 },
  { brand: "Casamigos", name: "Blanco", spiritType: "Tequila", category: "Blanco", salePrice: "13.00", sortOrder: 7 },
  { brand: "Casamigos", name: "Reposado", spiritType: "Tequila", category: "Reposado", salePrice: "13.00", sortOrder: 8 },
  { brand: "Casamigos", name: "Añejo", spiritType: "Tequila", category: "Añejo", salePrice: "15.00", sortOrder: 9 },
  { brand: "Patron", name: "Silver", spiritType: "Tequila", category: "Blanco", salePrice: "13.00", sortOrder: 10 },
  { brand: "Patron", name: "Reposado", spiritType: "Tequila", category: "Reposado", salePrice: "14.00", sortOrder: 11 },
  { brand: "Patron", name: "Añejo", spiritType: "Tequila", category: "Añejo", salePrice: "16.00", sortOrder: 12 },
  { brand: "Don Julio", name: "Blanco", spiritType: "Tequila", category: "Blanco", salePrice: "14.00", sortOrder: 13 },
  { brand: "Don Julio", name: "Reposado", spiritType: "Tequila", category: "Reposado", salePrice: "15.00", sortOrder: 14 },
  { brand: "Don Julio", name: "Añejo", spiritType: "Tequila", category: "Añejo", salePrice: "17.00", sortOrder: 15 },
  { brand: "Don Julio", name: "1942", spiritType: "Tequila", category: "Extra Añejo", salePrice: "30.00", sortOrder: 16 },
  { brand: "Clase Azul", name: "Reposado", spiritType: "Tequila", category: "Reposado", salePrice: "35.00", sortOrder: 17 },
  { brand: "Herradura", name: "Silver", spiritType: "Tequila", category: "Blanco", salePrice: "11.00", sortOrder: 18 },
  { brand: "Herradura", name: "Reposado", spiritType: "Tequila", category: "Reposado", salePrice: "12.00", sortOrder: 19 },
  { brand: "1800", name: "Silver", spiritType: "Tequila", category: "Blanco", salePrice: "10.00", sortOrder: 20 },
  { brand: "1800", name: "Reposado", spiritType: "Tequila", category: "Reposado", salePrice: "10.00", sortOrder: 21 },
  { brand: "1800", name: "Añejo", spiritType: "Tequila", category: "Añejo", salePrice: "12.00", sortOrder: 22 },
  { brand: "1800", name: "Cristalino", spiritType: "Tequila", category: "Cristalino", salePrice: "13.00", sortOrder: 23 },
  // Mezcal
  { brand: "Del Maguey", name: "Vida", spiritType: "Mezcal", category: "Joven", salePrice: "12.00", sortOrder: 30 },
  { brand: "Montelobos", name: "Espadín", spiritType: "Mezcal", category: "Joven", salePrice: "11.00", sortOrder: 31 },
  { brand: "Banhez", name: "Espadín/Barril", spiritType: "Mezcal", category: "Joven", salePrice: "10.00", sortOrder: 32 },
  // Sangrias Beer List
  { brand: "Modelo", name: "Especial", spiritType: "Beer", category: "Lager", salePrice: "5.00", sortOrder: 40 },
  { brand: "Modelo", name: "Negra", spiritType: "Beer", category: "Dark Lager", salePrice: "5.00", sortOrder: 41 },
  { brand: "Corona", name: "Extra", spiritType: "Beer", category: "Lager", salePrice: "5.00", sortOrder: 42 },
  { brand: "Dos Equis", name: "Lager Especial", spiritType: "Beer", category: "Lager", salePrice: "5.00", sortOrder: 43 },
  { brand: "Dos Equis", name: "Ambar", spiritType: "Beer", category: "Vienna Lager", salePrice: "5.00", sortOrder: 44 },
  { brand: "Pacifico", name: "Clara", spiritType: "Beer", category: "Pilsner", salePrice: "5.00", sortOrder: 45 },
  { brand: "Tecate", name: "Original", spiritType: "Beer", category: "Lager", salePrice: "4.50", sortOrder: 46 },
  { brand: "Victoria", name: "Lager", spiritType: "Beer", category: "Vienna Lager", salePrice: "5.00", sortOrder: 47 },
  { brand: "Sol", name: "Cerveza", spiritType: "Beer", category: "Lager", salePrice: "4.50", sortOrder: 48 },
  { brand: "Bohemia", name: "Pilsner", spiritType: "Beer", category: "Pilsner", salePrice: "5.50", sortOrder: 49 },
  { brand: "Estrella Jalisco", name: "Lager", spiritType: "Beer", category: "Lager", salePrice: "5.00", sortOrder: 50 },
  { brand: "Michelob", name: "Ultra", spiritType: "Beer", category: "Light Lager", salePrice: "5.00", sortOrder: 51 },
  { brand: "Bud Light", name: "Lager", spiritType: "Beer", category: "Light Lager", salePrice: "4.50", sortOrder: 52 },
  { brand: "Miller Lite", name: "Lager", spiritType: "Beer", category: "Light Lager", salePrice: "4.50", sortOrder: 53 },
  // Cocktail Mixers / Ingredients
  { brand: "Triple Sec", name: "House", spiritType: "Liqueur", category: "Liqueur", salePrice: null, sortOrder: 60 },
  { brand: "Grand Marnier", name: "Cordon Rouge", spiritType: "Liqueur", category: "Liqueur", salePrice: null, sortOrder: 61 },
  { brand: "Cointreau", name: "Orange Liqueur", spiritType: "Liqueur", category: "Liqueur", salePrice: null, sortOrder: 62 },
  { brand: "Chambord", name: "Raspberry Liqueur", spiritType: "Liqueur", category: "Liqueur", salePrice: null, sortOrder: 63 },
  { brand: "Midori", name: "Melon Liqueur", spiritType: "Liqueur", category: "Liqueur", salePrice: null, sortOrder: 64 },
  { brand: "Blue Curaçao", name: "House", spiritType: "Liqueur", category: "Liqueur", salePrice: null, sortOrder: 65 },
  { brand: "Kahlúa", name: "Coffee Liqueur", spiritType: "Liqueur", category: "Liqueur", salePrice: null, sortOrder: 66 },
  { brand: "Baileys", name: "Irish Cream", spiritType: "Liqueur", category: "Liqueur", salePrice: null, sortOrder: 67 },
];

for (const item of barItems) {
  await conn.query(
    `INSERT INTO bar_items (restaurantId, brand, name, spiritType, category, salePrice, sortOrder, isActive)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
    [SANGRIAS_ID, item.brand, item.name, item.spiritType, item.category, item.salePrice, item.sortOrder]
  );
}
console.log(`Seeded ${barItems.length} bar items for Sangrias`);

// ─── Sangrias Batch Recipes ──────────────────────────────────────────────
const recipes = [
  { name: "House Margarita Batch", category: "Batch Cocktail", description: "Sangrias signature house margarita batch. Tequila, triple sec, fresh lime juice, agave nectar. Yields ~20 servings.", glassType: "Margarita Glass" },
  { name: "Strawberry Margarita Batch", category: "Batch Cocktail", description: "Fresh strawberry purée, tequila, triple sec, lime juice, agave. Yields ~20 servings.", glassType: "Margarita Glass" },
  { name: "Mango Margarita Batch", category: "Batch Cocktail", description: "Mango purée, tequila, triple sec, lime juice, agave. Yields ~20 servings.", glassType: "Margarita Glass" },
  { name: "Spicy Jalapeño Margarita", category: "Specialty Margarita", description: "Jalapeño-infused tequila, fresh lime, agave, Tajín rim.", glassType: "Rocks Glass" },
  { name: "Cadillac Margarita", category: "Specialty Margarita", description: "Premium tequila, Grand Marnier float, fresh lime, agave.", glassType: "Margarita Glass" },
  { name: "Skinny Margarita", category: "Specialty Margarita", description: "Blanco tequila, fresh lime juice, splash of agave. No triple sec.", glassType: "Rocks Glass" },
  { name: "Sangria (Red)", category: "Sangria", description: "Red wine, brandy, triple sec, orange juice, mixed fruit, soda water.", glassType: "Wine Glass" },
  { name: "Sangria (White)", category: "Sangria", description: "White wine, peach schnapps, lemon juice, peaches, grapes, soda water.", glassType: "Wine Glass" },
  { name: "Paloma", category: "Cocktail", description: "Tequila, fresh grapefruit juice, lime juice, agave, topped with Squirt or Jarritos.", glassType: "Collins Glass" },
  { name: "Mexican Mule", category: "Cocktail", description: "Tequila, ginger beer, fresh lime juice, served in copper mug.", glassType: "Copper Mug" },
  { name: "Michelada", category: "Beer Cocktail", description: "Mexican lager, Clamato, lime juice, hot sauce, Worcestershire, Tajín rim.", glassType: "Pint Glass" },
  { name: "Horchata Cocktail", category: "Specialty", description: "Rum or Kahlúa, house horchata, cinnamon garnish.", glassType: "Rocks Glass" },
];

for (const recipe of recipes) {
  await conn.query(
    `INSERT INTO bar_recipes (restaurantId, name, category, description, glassType, isActive)
     VALUES (?, ?, ?, ?, ?, 1)`,
    [SANGRIAS_ID, recipe.name, recipe.category, recipe.description, recipe.glassType]
  );
}
console.log(`Seeded ${recipes.length} bar recipes for Sangrias`);

await conn.end();
console.log("Done seeding Sangrias bar data!");
