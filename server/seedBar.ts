/**
 * Bar seed script — loads all tequila/mezcal/liqueur data for Tipsy Taco
 * Run with: npx tsx server/seedBar.ts
 */
import { drizzle } from "drizzle-orm/mysql2";
import { eq } from "drizzle-orm";
import { barItems, barInventory, restaurants } from "../drizzle/schema";

const db = drizzle(process.env.DATABASE_URL!);

// ─── Tequila catalog data ─────────────────────────────────────────────────────
// Parsed from Tipsy Taco tequila list PDF
// Corrections applied:
//   Don Julio Blanco: "$$6.25" → $6.25
//   Casamigos Reposado Cristalino: "7.25" → $7.25
// Items with no price: salePrice = null (displayed as "Price TBD")

interface BarItemSeed {
  brand: string;
  name: string;
  spiritType: "Tequila" | "Mezcal" | "Liqueur";
  category: string;
  salePrice: number | null;
}

const TEQUILA_DATA: BarItemSeed[] = [
  // ── Cabo Wabo ──────────────────────────────────────────────────────────────
  { brand: "Cabo Wabo", name: "Blanco", spiritType: "Tequila", category: "Blanco", salePrice: 6.25 },
  { brand: "Cabo Wabo", name: "Reposado", spiritType: "Tequila", category: "Reposado", salePrice: 6.50 },
  { brand: "Cabo Wabo", name: "Añejo", spiritType: "Tequila", category: "Añejo", salePrice: 7.25 },

  // ── Milagro ────────────────────────────────────────────────────────────────
  { brand: "Milagro", name: "Blanco", spiritType: "Tequila", category: "Blanco", salePrice: 6.25 },
  { brand: "Milagro", name: "Reposado", spiritType: "Tequila", category: "Reposado", salePrice: 6.50 },
  { brand: "Milagro", name: "Añejo", spiritType: "Tequila", category: "Añejo", salePrice: 7.25 },

  // ── Don Ramón ──────────────────────────────────────────────────────────────
  { brand: "Don Ramón", name: "Blanco", spiritType: "Tequila", category: "Blanco", salePrice: 5.00 },

  // ── Herradura ──────────────────────────────────────────────────────────────
  { brand: "Herradura", name: "Blanco", spiritType: "Tequila", category: "Blanco", salePrice: 6.00 },
  { brand: "Herradura", name: "Añejo Legend", spiritType: "Tequila", category: "Añejo", salePrice: 9.75 },

  // ── Clase Azul ─────────────────────────────────────────────────────────────
  { brand: "Clase Azul", name: "Blanco", spiritType: "Tequila", category: "Blanco", salePrice: 16.00 },
  { brand: "Clase Azul", name: "Reposado", spiritType: "Tequila", category: "Reposado", salePrice: 16.00 },
  { brand: "Clase Azul", name: "Blend Gold", spiritType: "Tequila", category: "Blend", salePrice: 28.00 },

  // ── Jose Cuervo ────────────────────────────────────────────────────────────
  { brand: "Jose Cuervo", name: "Blanco Platino Reserva", spiritType: "Tequila", category: "Blanco", salePrice: 16.00 },
  { brand: "Jose Cuervo", name: "Extra Añejo Reserva", spiritType: "Tequila", category: "Extra Añejo", salePrice: 17.00 },
  { brand: "Jose Cuervo", name: "Reposado Tradicional", spiritType: "Tequila", category: "Reposado", salePrice: 6.00 },
  { brand: "Jose Cuervo", name: "Añejo Cristalino Reserva", spiritType: "Tequila", category: "Cristalino", salePrice: null },
  { brand: "Jose Cuervo", name: "Blanco Devil's Reserve", spiritType: "Tequila", category: "Blanco", salePrice: 10.00 },

  // ── Centenario ─────────────────────────────────────────────────────────────
  { brand: "Centenario", name: "Reposado", spiritType: "Tequila", category: "Reposado", salePrice: 6.50 },
  { brand: "Centenario", name: "Añejo", spiritType: "Tequila", category: "Añejo", salePrice: 10.00 },
  { brand: "Centenario", name: "Añejo Cristalino", spiritType: "Tequila", category: "Cristalino", salePrice: 8.00 },

  // ── Espolón ────────────────────────────────────────────────────────────────
  { brand: "Espolón", name: "Blanco", spiritType: "Tequila", category: "Blanco", salePrice: 6.00 },
  { brand: "Espolón", name: "Reposado", spiritType: "Tequila", category: "Reposado", salePrice: 6.25 },

  // ── Código ─────────────────────────────────────────────────────────────────
  { brand: "Código", name: "Blanco", spiritType: "Tequila", category: "Blanco", salePrice: 6.50 },
  { brand: "Código", name: "Reposado", spiritType: "Tequila", category: "Reposado", salePrice: 8.50 },

  // ── El Mayor ───────────────────────────────────────────────────────────────
  { brand: "El Mayor", name: "Blanco", spiritType: "Tequila", category: "Blanco", salePrice: 6.00 },
  { brand: "El Mayor", name: "Reposado", spiritType: "Tequila", category: "Reposado", salePrice: 6.25 },
  { brand: "El Mayor", name: "Añejo", spiritType: "Tequila", category: "Añejo", salePrice: 7.00 },

  // ── Patrón ─────────────────────────────────────────────────────────────────
  { brand: "Patrón", name: "Blanco", spiritType: "Tequila", category: "Blanco", salePrice: 6.75 },
  { brand: "Patrón", name: "Blanco El Cielo", spiritType: "Tequila", category: "Blanco", salePrice: 9.50 },
  { brand: "Patrón", name: "Reposado", spiritType: "Tequila", category: "Reposado", salePrice: 7.75 },
  { brand: "Patrón", name: "Reposado El Alto", spiritType: "Tequila", category: "Reposado", salePrice: 12.00 },
  { brand: "Patrón", name: "Reposado Barrel Select", spiritType: "Tequila", category: "Reposado", salePrice: null },
  { brand: "Patrón", name: "Añejo", spiritType: "Tequila", category: "Añejo", salePrice: 8.75 },
  { brand: "Patrón", name: "Añejo Cristalino", spiritType: "Tequila", category: "Cristalino", salePrice: 8.75 },

  // ── Nosotros ───────────────────────────────────────────────────────────────
  { brand: "Nosotros", name: "Blanco", spiritType: "Tequila", category: "Blanco", salePrice: 5.75 },
  { brand: "Nosotros", name: "Reposado", spiritType: "Tequila", category: "Reposado", salePrice: 6.50 },
  { brand: "Nosotros", name: "Mezcal", spiritType: "Mezcal", category: "Mezcal", salePrice: 7.00 },
  { brand: "Nosotros", name: "Añejo Madera", spiritType: "Tequila", category: "Añejo", salePrice: 30.00 },

  // ── Severo ─────────────────────────────────────────────────────────────────
  { brand: "Severo", name: "Reposado", spiritType: "Tequila", category: "Reposado", salePrice: 6.75 },
  { brand: "Severo", name: "Añejo", spiritType: "Tequila", category: "Añejo", salePrice: 7.75 },

  // ── Score ──────────────────────────────────────────────────────────────────
  { brand: "Score", name: "Reposado", spiritType: "Tequila", category: "Reposado", salePrice: 11.00 },

  // ── Chaquira ───────────────────────────────────────────────────────────────
  { brand: "Chaquira", name: "Blanco", spiritType: "Tequila", category: "Blanco", salePrice: 50.00 },

  // ── Mandala ────────────────────────────────────────────────────────────────
  { brand: "Mandala", name: "Añejo", spiritType: "Tequila", category: "Añejo", salePrice: 10.50 },
  { brand: "Mandala", name: "Extra Añejo", spiritType: "Tequila", category: "Extra Añejo", salePrice: 16.00 },
  { brand: "Mandala", name: "Añejo Love", spiritType: "Tequila", category: "Añejo", salePrice: 13.50 },
  { brand: "Mandala", name: "Añejo 2024 Día de Los Muertos", spiritType: "Tequila", category: "Añejo", salePrice: 13.50 },
  { brand: "Mandala", name: "Añejo 2025 Día de Los Muertos", spiritType: "Tequila", category: "Añejo", salePrice: 13.50 },

  // ── Maestro Dobel ──────────────────────────────────────────────────────────
  { brand: "Maestro Dobel", name: "Extra Añejo Cristalino", spiritType: "Tequila", category: "Cristalino", salePrice: 18.00 },

  // ── Casamigos ──────────────────────────────────────────────────────────────
  { brand: "Casamigos", name: "Blanco Jalapeño", spiritType: "Tequila", category: "Blanco", salePrice: null },
  { brand: "Casamigos", name: "Reposado", spiritType: "Tequila", category: "Reposado", salePrice: 6.50 },
  { brand: "Casamigos", name: "Reposado Cristalino", spiritType: "Tequila", category: "Cristalino", salePrice: 7.25 }, // corrected: was "7.25" missing $
  { brand: "Casamigos", name: "Añejo", spiritType: "Tequila", category: "Añejo", salePrice: 6.75 },
  { brand: "Casamigos", name: "Mezcal", spiritType: "Mezcal", category: "Mezcal", salePrice: 6.75 },

  // ── Fortaleza ──────────────────────────────────────────────────────────────
  { brand: "Fortaleza", name: "Blanco", spiritType: "Tequila", category: "Blanco", salePrice: 10.00 },
  { brand: "Fortaleza", name: "Reposado", spiritType: "Tequila", category: "Reposado", salePrice: 12.00 },
  { brand: "Fortaleza", name: "Añejo", spiritType: "Tequila", category: "Añejo", salePrice: 15.00 },

  // ── 21 Seeds ───────────────────────────────────────────────────────────────
  { brand: "21 Seeds", name: "Blanco Cucumber Jalapeño", spiritType: "Tequila", category: "Blanco", salePrice: 5.75 },
  { brand: "21 Seeds", name: "Blanco Valencia Orange", spiritType: "Tequila", category: "Blanco", salePrice: 5.75 },
  { brand: "21 Seeds", name: "Blanco Grapefruit Hibiscus", spiritType: "Tequila", category: "Blanco", salePrice: 5.75 },

  // ── Cazadores ──────────────────────────────────────────────────────────────
  { brand: "Cazadores", name: "Blanco", spiritType: "Tequila", category: "Blanco", salePrice: 6.00 },
  { brand: "Cazadores", name: "Reposado", spiritType: "Tequila", category: "Reposado", salePrice: 6.25 },
  { brand: "Cazadores", name: "Añejo", spiritType: "Tequila", category: "Añejo", salePrice: 6.50 },
  { brand: "Cazadores", name: "Café Liqueur", spiritType: "Liqueur", category: "Liqueur", salePrice: 6.00 },

  // ── Corralejo ──────────────────────────────────────────────────────────────
  { brand: "Corralejo", name: "Blanco", spiritType: "Tequila", category: "Blanco", salePrice: 6.25 },
  { brand: "Corralejo", name: "Reposado", spiritType: "Tequila", category: "Reposado", salePrice: 6.50 },
  { brand: "Corralejo", name: "Añejo", spiritType: "Tequila", category: "Añejo", salePrice: 7.25 },

  // ── 1800 ───────────────────────────────────────────────────────────────────
  { brand: "1800", name: "Blanco", spiritType: "Tequila", category: "Blanco", salePrice: 6.75 },
  { brand: "1800", name: "Blanco Coconut", spiritType: "Tequila", category: "Blanco", salePrice: 6.75 },
  { brand: "1800", name: "Añejo Cristalino", spiritType: "Tequila", category: "Cristalino", salePrice: 8.50 },
  { brand: "1800", name: "Extra Añejo Milenio", spiritType: "Tequila", category: "Extra Añejo", salePrice: 18.00 },

  // ── Don Julio ──────────────────────────────────────────────────────────────
  { brand: "Don Julio", name: "Blanco", spiritType: "Tequila", category: "Blanco", salePrice: 6.25 }, // corrected: was "$$6.25"
  { brand: "Don Julio", name: "Reposado", spiritType: "Tequila", category: "Reposado", salePrice: 6.50 },
  { brand: "Don Julio", name: "Reposado Rosado", spiritType: "Tequila", category: "Reposado", salePrice: 12.00 },
  { brand: "Don Julio", name: "Añejo", spiritType: "Tequila", category: "Añejo", salePrice: 7.00 },
  { brand: "Don Julio", name: "Añejo Cristalino 70", spiritType: "Tequila", category: "Cristalino", salePrice: 8.00 },
  { brand: "Don Julio", name: "Añejo 1942", spiritType: "Tequila", category: "Añejo", salePrice: 19.42 },
  { brand: "Don Julio", name: "Blend Alma Miel", spiritType: "Tequila", category: "Blend", salePrice: 10.00 },

  // ── Cincoro ────────────────────────────────────────────────────────────────
  { brand: "Cincoro", name: "Añejo", spiritType: "Tequila", category: "Añejo", salePrice: 12.00 },

  // ── Coramino ───────────────────────────────────────────────────────────────
  { brand: "Coramino", name: "Reposado", spiritType: "Tequila", category: "Reposado", salePrice: 8.00 },
  { brand: "Coramino", name: "Reposado Cristalino", spiritType: "Tequila", category: "Cristalino", salePrice: 9.00 },

  // ── Avión ──────────────────────────────────────────────────────────────────
  { brand: "Avión", name: "Blanco", spiritType: "Tequila", category: "Blanco", salePrice: 6.75 },
  { brand: "Avión", name: "Añejo Cristalino Reserva", spiritType: "Tequila", category: "Cristalino", salePrice: 13.00 },

  // ── Hornitos ───────────────────────────────────────────────────────────────
  { brand: "Hornitos", name: "Blanco", spiritType: "Tequila", category: "Blanco", salePrice: 5.00 },
  { brand: "Hornitos", name: "Blanco Pineapple", spiritType: "Tequila", category: "Blanco", salePrice: null },
  { brand: "Hornitos", name: "Reposado", spiritType: "Tequila", category: "Reposado", salePrice: 5.25 },
  { brand: "Hornitos", name: "Añejo Cristalino Reserva", spiritType: "Tequila", category: "Cristalino", salePrice: 6.00 },

  // ── YaVe ───────────────────────────────────────────────────────────────────
  { brand: "YaVe", name: "Reposado", spiritType: "Tequila", category: "Reposado", salePrice: 5.75 },

  // ── Komos ──────────────────────────────────────────────────────────────────
  { brand: "Komos", name: "Añejo Cristalino", spiritType: "Tequila", category: "Cristalino", salePrice: 14.00 },

  // ── Patsch ─────────────────────────────────────────────────────────────────
  { brand: "Patsch", name: "Blanco", spiritType: "Tequila", category: "Blanco", salePrice: 8.00 },

  // ── Butterfly Canon ────────────────────────────────────────────────────────
  { brand: "Butterfly Canon", name: "Reposado", spiritType: "Tequila", category: "Reposado", salePrice: null },

  // ── Grand Mayan ────────────────────────────────────────────────────────────
  { brand: "Grand Mayan", name: "Reposado", spiritType: "Tequila", category: "Reposado", salePrice: 8.00 },

  // ── Tita Doña Celia ────────────────────────────────────────────────────────
  { brand: "Tita Doña Celia", name: "Blanco", spiritType: "Tequila", category: "Blanco", salePrice: 7.00 },
  { brand: "Tita Doña Celia", name: "Añejo", spiritType: "Tequila", category: "Añejo", salePrice: 9.00 },

  // ── Casa Maestri ───────────────────────────────────────────────────────────
  { brand: "Casa Maestri", name: "Blanco Reserva", spiritType: "Tequila", category: "Blanco", salePrice: 7.75 },

  // ── Frida Kahlo ────────────────────────────────────────────────────────────
  { brand: "Frida Kahlo", name: "Blanco", spiritType: "Tequila", category: "Blanco", salePrice: 6.00 },
  { brand: "Frida Kahlo", name: "Añejo", spiritType: "Tequila", category: "Añejo", salePrice: 7.00 },

  // ── Superbird ──────────────────────────────────────────────────────────────
  { brand: "Superbird", name: "Blanco", spiritType: "Tequila", category: "Blanco", salePrice: 6.00 },
  { brand: "Superbird", name: "Blanco Fuego", spiritType: "Tequila", category: "Blanco", salePrice: 6.50 },
  { brand: "Superbird", name: "Reposado", spiritType: "Tequila", category: "Reposado", salePrice: 6.25 },

  // ── Don Chinto ─────────────────────────────────────────────────────────────
  { brand: "Don Chinto", name: "Reposado", spiritType: "Tequila", category: "Reposado", salePrice: 8.00 },

  // ── Skelly ─────────────────────────────────────────────────────────────────
  { brand: "Skelly", name: "Blanco", spiritType: "Tequila", category: "Blanco", salePrice: 8.00 },
  { brand: "Skelly", name: "Reposado", spiritType: "Tequila", category: "Reposado", salePrice: 9.00 },
  { brand: "Skelly", name: "Añejo", spiritType: "Tequila", category: "Añejo", salePrice: 13.00 },

  // ── Flecha Azul ────────────────────────────────────────────────────────────
  { brand: "Flecha Azul", name: "Blanco", spiritType: "Tequila", category: "Blanco", salePrice: null },

  // ── Nueveuno ───────────────────────────────────────────────────────────────
  { brand: "Nueveuno", name: "Blanco", spiritType: "Tequila", category: "Blanco", salePrice: 6.75 },
  { brand: "Nueveuno", name: "Añejo", spiritType: "Tequila", category: "Añejo", salePrice: 8.75 },

  // ── Mayenda ────────────────────────────────────────────────────────────────
  { brand: "Mayenda", name: "Blanco", spiritType: "Tequila", category: "Blanco", salePrice: 5.75 },

  // ── 400 Conejos ────────────────────────────────────────────────────────────
  { brand: "400 Conejos", name: "Mezcal", spiritType: "Mezcal", category: "Mezcal", salePrice: 5.75 },

  // ── Agave de Oro ───────────────────────────────────────────────────────────
  { brand: "Agave de Oro", name: "Blanco", spiritType: "Tequila", category: "Blanco", salePrice: 5.25 },

  // ── El Bandido Yankee ──────────────────────────────────────────────────────
  { brand: "El Bandido Yankee", name: "Blanco", spiritType: "Tequila", category: "Blanco", salePrice: null },
  { brand: "El Bandido Yankee", name: "Reposado", spiritType: "Tequila", category: "Reposado", salePrice: null },
  { brand: "El Bandido Yankee", name: "Añejo", spiritType: "Tequila", category: "Añejo", salePrice: null },

  // ── El Mexicano ────────────────────────────────────────────────────────────
  { brand: "El Mexicano", name: "Blanco", spiritType: "Tequila", category: "Blanco", salePrice: null },
  { brand: "El Mexicano", name: "Blanco 90", spiritType: "Tequila", category: "Blanco", salePrice: null },
  { brand: "El Mexicano", name: "Reposado", spiritType: "Tequila", category: "Reposado", salePrice: null },

  // ── Casa del Sol ───────────────────────────────────────────────────────────
  { brand: "Casa del Sol", name: "Añejo", spiritType: "Tequila", category: "Añejo", salePrice: null },

  // ── Bellagave ──────────────────────────────────────────────────────────────
  { brand: "Bellagave", name: "Blanco Mango Jalapeño", spiritType: "Tequila", category: "Blanco", salePrice: null },

  // ── 818 ────────────────────────────────────────────────────────────────────
  { brand: "818", name: "Añejo", spiritType: "Tequila", category: "Añejo", salePrice: 16.00 },

  // ── Chica Chida ────────────────────────────────────────────────────────────
  { brand: "Chica Chida", name: "Peanut Butter Liqueur", spiritType: "Liqueur", category: "Liqueur", salePrice: 4.75 },

  // ── 43 ─────────────────────────────────────────────────────────────────────
  { brand: "43", name: "Citrus Liqueur", spiritType: "Liqueur", category: "Liqueur", salePrice: null },

  // ── Ancho Reyes ────────────────────────────────────────────────────────────
  { brand: "Ancho Reyes", name: "Chile Poblano Liqueur", spiritType: "Liqueur", category: "Liqueur", salePrice: null },
  { brand: "Ancho Reyes", name: "Chile Ancho Liqueur", spiritType: "Liqueur", category: "Liqueur", salePrice: null },
];

async function seedBar() {
  console.log("🍹 Seeding bar catalog for Tipsy Taco...");

  // Get Tipsy Taco restaurant ID
  const allRestaurants = await db.select().from(restaurants);
  const tipsyTaco = allRestaurants.find(r => r.slug === "tipsy-taco");
  if (!tipsyTaco) {
    throw new Error("Tipsy Taco restaurant not found. Run the main seed first.");
  }
  const restaurantId = tipsyTaco.id;
  console.log(`  Found Tipsy Taco (id=${restaurantId})`);

  // Clear existing bar data for this restaurant
  const existingItems = await db.select().from(barItems).where(eq(barItems.restaurantId, restaurantId));
  if (existingItems.length > 0) {
    console.log(`  Clearing ${existingItems.length} existing bar items...`);
    for (const item of existingItems) {
      await db.delete(barInventory).where(eq(barInventory.barItemId, item.id));
    }
    await db.delete(barItems).where(eq(barItems.restaurantId, restaurantId));
  }

  // Sort brands alphabetically, then insert
  const sortedData = [...TEQUILA_DATA].sort((a, b) => {
    const brandCmp = a.brand.localeCompare(b.brand);
    if (brandCmp !== 0) return brandCmp;
    // Within brand: Blanco → Reposado → Añejo → Extra Añejo → Cristalino → Mezcal → Liqueur → Blend → Other
    const categoryOrder: Record<string, number> = {
      "Blanco": 1, "Reposado": 2, "Añejo": 3, "Extra Añejo": 4,
      "Cristalino": 5, "Mezcal": 6, "Liqueur": 7, "Blend": 8, "Other": 9,
    };
    const aOrd = categoryOrder[a.category] ?? 9;
    const bOrd = categoryOrder[b.category] ?? 9;
    return aOrd - bOrd;
  });

  let sortOrder = 1;
  let insertedCount = 0;
  let inventoryCount = 0;

  for (const item of sortedData) {
    const [inserted] = await db.insert(barItems).values({
      restaurantId,
      brand: item.brand,
      name: item.name,
      spiritType: item.spiritType,
      category: item.category,
      salePrice: item.salePrice !== null ? String(item.salePrice) : null,
      sortOrder: sortOrder++,
    });

    // Create inventory record with default values (0 bottles, par=2, reorder at 1)
    const newId = (inserted as any).insertId;
    if (newId) {
      await db.insert(barInventory).values({
        barItemId: newId,
        restaurantId,
        bottleCount: "0",
        parLevel: "2",
        reorderPoint: "1",
      });
      inventoryCount++;
    }
    insertedCount++;
  }

  console.log(`  ✅ Inserted ${insertedCount} bar items`);
  console.log(`  ✅ Created ${inventoryCount} inventory records`);
  console.log("🍹 Bar seed complete!");
}

seedBar()
  .then(() => process.exit(0))
  .catch(err => {
    console.error("Bar seed failed:", err);
    process.exit(1);
  });
