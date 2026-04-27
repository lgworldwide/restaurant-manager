import { Express } from "express";
import multer from "multer";
import { invokeLLM } from "./_core/llm";
import { getDb } from "./db";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 16 * 1024 * 1024 }, // 16MB
});

const RECIPE_EXTRACTION_PROMPT = `You are a bar recipe extraction assistant for a restaurant.
Extract cocktail/drink recipes from the provided document (could be a PDF, image, or text).

Return a JSON object with this exact structure:
{
  "recipes": [
    {
      "name": "string - the cocktail/drink name",
      "category": "string - e.g. Margarita, Martini, Specialty, Classic, Frozen, Beer Cocktail, Non-Alcoholic, Sangria, Shot, etc.",
      "description": "string or null - brief description if available",
      "glassType": "string or null - e.g. Rocks, Martini, Collins, Pint, Coupe, etc.",
      "ingredients": [
        {
          "ingredientName": "string - e.g. Patron Silver, Triple Sec, Lime Juice",
          "quantity": "number - amount",
          "unit": "string - oz, dash, splash, ml, count, etc.",
          "isSpirit": "boolean - true if this is a spirit/liquor (tequila, vodka, rum, whiskey, etc.)",
          "notes": "string or null"
        }
      ]
    }
  ],
  "confidence": "high|medium|low",
  "notes": "any observations about the extraction - unclear items, partial recipes, etc."
}

Be thorough - extract EVERY recipe you can find. Include all ingredients with quantities.
If quantities are not specified, make reasonable estimates for a standard cocktail.
Mark spirits/liquors as isSpirit: true so they can be linked to the bar catalog.`;

export function registerRecipeUploadRoutes(app: Express) {
  // Image-based recipe extraction
  app.post("/api/recipes/extract", upload.single("file"), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file provided" });
      }

      const base64 = req.file.buffer.toString("base64");
      const mimeType = req.file.mimetype || "application/octet-stream";
      const restaurantSlug = req.body.restaurantSlug || "sangrias";

      let messages: any[];

      // For images, use image_url content type
      if (mimeType.startsWith("image/")) {
        messages = [
          { role: "system", content: RECIPE_EXTRACTION_PROMPT },
          {
            role: "user",
            content: [
              {
                type: "text",
                text: "Extract all bar/cocktail recipes from this document image. Include every recipe with all ingredients and quantities.",
              },
              {
                type: "image_url",
                image_url: {
                  url: `data:${mimeType};base64,${base64}`,
                  detail: "high",
                },
              },
            ],
          },
        ];
      } else if (mimeType === "application/pdf") {
        // For PDFs, use file_url content type
        messages = [
          { role: "system", content: RECIPE_EXTRACTION_PROMPT },
          {
            role: "user",
            content: [
              {
                type: "text",
                text: "Extract all bar/cocktail recipes from this PDF document. Include every recipe with all ingredients and quantities.",
              },
              {
                type: "file_url",
                file_url: {
                  url: `data:${mimeType};base64,${base64}`,
                  mime_type: "application/pdf" as any,
                },
              },
            ],
          },
        ];
      } else {
        // For text/csv files, decode and send as text
        const textContent = req.file.buffer.toString("utf-8");
        messages = [
          { role: "system", content: RECIPE_EXTRACTION_PROMPT },
          {
            role: "user",
            content: `Extract all bar/cocktail recipes from this document:\n\n${textContent}`,
          },
        ];
      }

      const response = await invokeLLM({
        messages,
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "recipe_extraction",
            strict: true,
            schema: {
              type: "object",
              properties: {
                recipes: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      name: { type: "string" },
                      category: { type: "string" },
                      description: { type: ["string", "null"] },
                      glassType: { type: ["string", "null"] },
                      ingredients: {
                        type: "array",
                        items: {
                          type: "object",
                          properties: {
                            ingredientName: { type: "string" },
                            quantity: { type: "number" },
                            unit: { type: "string" },
                            isSpirit: { type: "boolean" },
                            notes: { type: ["string", "null"] },
                          },
                          required: ["ingredientName", "quantity", "unit", "isSpirit", "notes"],
                          additionalProperties: false,
                        },
                      },
                    },
                    required: ["name", "category", "description", "glassType", "ingredients"],
                    additionalProperties: false,
                  },
                },
                confidence: { type: "string", enum: ["high", "medium", "low"] },
                notes: { type: ["string", "null"] },
              },
              required: ["recipes", "confidence", "notes"],
              additionalProperties: false,
            },
          },
        },
      });

      const content = response.choices?.[0]?.message?.content as string | undefined;
      if (!content) {
        return res.status(500).json({ error: "No response from AI" });
      }

      const extracted = JSON.parse(content);
      res.json({ success: true, ...extracted });
    } catch (error: any) {
      console.error("Recipe extraction error:", error);
      res.status(500).json({ error: error.message || "Failed to extract recipes" });
    }
  });

  // Save extracted recipes to the database
  app.post("/api/recipes/import", async (req, res) => {
    try {
      const { restaurantSlug, recipes } = req.body;
      if (!restaurantSlug || !recipes || !Array.isArray(recipes)) {
        return res.status(400).json({ error: "restaurantSlug and recipes array required" });
      }

      const db = await getDb();
      if (!db) return res.status(500).json({ error: "DB unavailable" });

      const { restaurants, barRecipes, barRecipeIngredients, barItems } = await import("../drizzle/schema");
      const { eq, and } = await import("drizzle-orm");

      // Get restaurant
      const [restaurant] = await db
        .select()
        .from(restaurants)
        .where(eq(restaurants.slug, restaurantSlug));
      if (!restaurant) return res.status(404).json({ error: "Restaurant not found" });

      // Get all bar items for matching spirits
      const allBarItems = await db
        .select({ id: barItems.id, brand: barItems.brand, name: barItems.name, spiritType: barItems.spiritType })
        .from(barItems)
        .where(eq(barItems.restaurantId, restaurant.id));

      let importedCount = 0;
      let skippedCount = 0;

      for (const recipe of recipes) {
        // Check if recipe already exists
        const existing = await db
          .select({ id: barRecipes.id })
          .from(barRecipes)
          .where(and(eq(barRecipes.restaurantId, restaurant.id), eq(barRecipes.name, recipe.name)));

        if (existing.length > 0) {
          skippedCount++;
          continue;
        }

        // Create recipe
        const [result] = await db.insert(barRecipes).values({
          restaurantId: restaurant.id,
          name: recipe.name,
          category: recipe.category || null,
          description: recipe.description || null,
          glassType: recipe.glassType || null,
          toastMenuItemName: null,
        });

        const recipeId = result.insertId;

        // Add ingredients
        if (recipe.ingredients && recipe.ingredients.length > 0) {
          const ingredientValues = recipe.ingredients.map((ing: any, idx: number) => {
            // Try to match spirit ingredients to bar items
            let barItemId: number | null = null;
            if (ing.isSpirit) {
              const ingNameLower = ing.ingredientName.toLowerCase();
              const match = allBarItems.find(
                (bi) =>
                  bi.brand.toLowerCase().includes(ingNameLower) ||
                  bi.name.toLowerCase().includes(ingNameLower) ||
                  ingNameLower.includes(bi.brand.toLowerCase()) ||
                  ingNameLower.includes(bi.name.toLowerCase())
              );
              if (match) barItemId = match.id;
            }

            return {
              recipeId,
              barItemId,
              ingredientName: ing.ingredientName,
              quantityOz: String(ing.quantity),
              unit: ing.unit || "oz",
              notes: ing.notes || null,
              sortOrder: idx,
            };
          });

          await db.insert(barRecipeIngredients).values(ingredientValues);
        }

        importedCount++;
      }

      res.json({
        success: true,
        imported: importedCount,
        skipped: skippedCount,
        total: recipes.length,
      });
    } catch (error: any) {
      console.error("Recipe import error:", error);
      res.status(500).json({ error: error.message || "Failed to import recipes" });
    }
  });
}
