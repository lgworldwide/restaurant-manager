import type { Express } from "express";
import multer from "multer";
import { invokeLLM } from "./_core/llm";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 16 * 1024 * 1024 },
});

export function registerCOGSUploadRoutes(app: Express) {
  // Toast CSV upload → parse and return structured sales data
  app.post("/api/cogs/upload-csv", upload.single("file"), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file provided" });
      }

      const csvText = req.file.buffer.toString("utf-8");
      const lines = csvText.split("\n").filter(l => l.trim());
      if (lines.length < 2) {
        return res.status(400).json({ error: "CSV file is empty or has no data rows" });
      }

      // Parse CSV headers and rows
      const headers = lines[0].split(",").map(h => h.trim().replace(/^"|"$/g, "").toLowerCase());
      const rows: Record<string, string>[] = [];
      for (let i = 1; i < lines.length; i++) {
        const values = lines[i].split(",").map(v => v.trim().replace(/^"|"$/g, ""));
        const row: Record<string, string> = {};
        headers.forEach((h, idx) => { row[h] = values[idx] || ""; });
        rows.push(row);
      }

      // Try to auto-detect common Toast CSV columns
      const itemCol = headers.find(h => /item|menu.?item|product|name/i.test(h)) || headers[0];
      const qtyCol = headers.find(h => /qty|quantity|count|sold|units/i.test(h));
      const revenueCol = headers.find(h => /revenue|sales|total|amount|price/i.test(h));
      const dateCol = headers.find(h => /date|day|period/i.test(h));
      const categoryCol = headers.find(h => /category|group|type/i.test(h));

      const parsedItems = rows.map(r => ({
        itemName: r[itemCol] || "",
        quantity: qtyCol ? parseFloat(r[qtyCol]) || 0 : 0,
        revenue: revenueCol ? parseFloat(r[revenueCol]?.replace(/[$,]/g, "")) || 0 : 0,
        date: dateCol ? r[dateCol] : "",
        category: categoryCol ? r[categoryCol] : "",
      })).filter(item => item.itemName);

      return res.json({
        success: true,
        data: {
          headers,
          totalRows: rows.length,
          parsedItems,
          detectedColumns: { itemCol, qtyCol, revenueCol, dateCol, categoryCol },
        },
      });
    } catch (err: any) {
      console.error("CSV parse error:", err);
      return res.status(500).json({ error: err.message || "Failed to parse CSV" });
    }
  });

  // AI analysis of COGS data
  app.post("/api/cogs/ai-analysis", async (req, res) => {
    try {
      const { salesData, inventoryData, cogsEntries, restaurantName } = req.body;

      const prompt = `You are a restaurant cost-of-goods-sold (COGS) analyst for ${restaurantName || "a restaurant"} in Appleton, WI.

Analyze the following data and provide actionable insights:

SALES DATA (from Toast POS):
${JSON.stringify(salesData || [], null, 2)}

INVENTORY DATA (current stock levels):
${JSON.stringify(inventoryData || [], null, 2)}

RECENT COGS ENTRIES:
${JSON.stringify(cogsEntries || [], null, 2)}

Provide your analysis as a JSON object with this exact structure:
{
  "overallHealthScore": number (1-100, where 100 is excellent cost control),
  "totalTheoreticalCost": number (estimated cost based on sales mix),
  "totalActualCost": number (from COGS entries),
  "variancePercentage": number,
  "topVarianceItems": [
    { "itemName": "string", "variancePercent": number, "possibleCause": "string", "recommendation": "string" }
  ],
  "costSavingOpportunities": [
    { "area": "string", "potentialSavings": "string", "action": "string" }
  ],
  "wasteAlerts": [
    { "item": "string", "severity": "high|medium|low", "detail": "string" }
  ],
  "trendInsights": [
    { "insight": "string", "impact": "positive|negative|neutral" }
  ],
  "summary": "string (2-3 sentence executive summary)"
}

Be specific and actionable. Reference actual item names and numbers from the data.`;

      const response = await invokeLLM({
        messages: [
          { role: "system", content: "You are a restaurant COGS analyst. Always respond with valid JSON matching the requested schema." },
          { role: "user", content: prompt },
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "cogs_analysis",
            strict: true,
            schema: {
              type: "object",
              properties: {
                overallHealthScore: { type: "number", description: "1-100 score" },
                totalTheoreticalCost: { type: "number" },
                totalActualCost: { type: "number" },
                variancePercentage: { type: "number" },
                topVarianceItems: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      itemName: { type: "string" },
                      variancePercent: { type: "number" },
                      possibleCause: { type: "string" },
                      recommendation: { type: "string" },
                    },
                    required: ["itemName", "variancePercent", "possibleCause", "recommendation"],
                    additionalProperties: false,
                  },
                },
                costSavingOpportunities: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      area: { type: "string" },
                      potentialSavings: { type: "string" },
                      action: { type: "string" },
                    },
                    required: ["area", "potentialSavings", "action"],
                    additionalProperties: false,
                  },
                },
                wasteAlerts: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      item: { type: "string" },
                      severity: { type: "string" },
                      detail: { type: "string" },
                    },
                    required: ["item", "severity", "detail"],
                    additionalProperties: false,
                  },
                },
                trendInsights: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      insight: { type: "string" },
                      impact: { type: "string" },
                    },
                    required: ["insight", "impact"],
                    additionalProperties: false,
                  },
                },
                summary: { type: "string" },
              },
              required: ["overallHealthScore", "totalTheoreticalCost", "totalActualCost", "variancePercentage", "topVarianceItems", "costSavingOpportunities", "wasteAlerts", "trendInsights", "summary"],
              additionalProperties: false,
            },
          },
        },
      });

      const rawContent = response.choices?.[0]?.message?.content;
      if (!rawContent) {
        return res.status(500).json({ error: "No response from AI" });
      }
      const contentStr = typeof rawContent === "string" ? rawContent : JSON.stringify(rawContent);
      const analysis = JSON.parse(contentStr);
      return res.json({ success: true, analysis });
    } catch (err: any) {
      console.error("AI analysis error:", err);
      return res.status(500).json({ error: err.message || "AI analysis failed" });
    }
  });
}
