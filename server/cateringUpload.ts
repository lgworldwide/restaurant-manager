import { Express } from "express";
import multer from "multer";
import { invokeLLM } from "./_core/llm";

// In-memory storage for uploads (we don't persist the files, just process them)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 16 * 1024 * 1024 }, // 16MB limit
});

const EXTRACTION_SYSTEM_PROMPT = `You are a catering order extraction assistant for Sangrias restaurant.
Extract catering event details and packing list items from the provided content.
Return a JSON object with this exact structure:
{
  "eventName": "string or null",
  "clientName": "string or null",
  "clientPhone": "string or null",
  "clientEmail": "string or null",
  "eventDate": "YYYY-MM-DD or null",
  "eventTime": "HH:MM or null",
  "guestCount": number or null,
  "eventType": "wedding|corporate|birthday|quinceañera|graduation|general or null",
  "orderTotal": number or null,
  "deliveryAddress": "string or null",
  "deliveryNotes": "string or null",
  "menuSummary": "string or null",
  "packingItems": [
    { "itemName": "string", "quantity": number, "unit": "string", "notes": "string or null" }
  ],
  "confidence": "high|medium|low",
  "notes": "any important observations about the extraction"
}
Be thorough — extract every food item, supply, and quantity you can find.
For items without explicit quantities, use reasonable estimates based on guest count if available.`;

export function registerCateringUploadRoutes(app: Express) {
  // Image upload + AI extraction
  app.post("/api/catering/extract-image", upload.single("image"), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No image file provided" });
      }

      const base64Image = req.file.buffer.toString("base64");
      const mimeType = req.file.mimetype || "image/jpeg";

      const response = await invokeLLM({
        messages: [
          { role: "system", content: EXTRACTION_SYSTEM_PROMPT },
          {
            role: "user",
            content: [
              {
                type: "text",
                text: "Please extract all catering event details and packing list items from this image. This could be a screenshot of an order, a handwritten order form, an invoice, or any other order document.",
              },
              {
                type: "image_url",
                image_url: {
                  url: `data:${mimeType};base64,${base64Image}`,
                  detail: "high",
                },
              },
            ],
          },
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "catering_extraction",
            strict: true,
            schema: {
              type: "object",
              properties: {
                eventName: { type: ["string", "null"] },
                clientName: { type: ["string", "null"] },
                clientPhone: { type: ["string", "null"] },
                clientEmail: { type: ["string", "null"] },
                eventDate: { type: ["string", "null"] },
                eventTime: { type: ["string", "null"] },
                guestCount: { type: ["number", "null"] },
                eventType: { type: ["string", "null"] },
                orderTotal: { type: ["number", "null"] },
                deliveryAddress: { type: ["string", "null"] },
                deliveryNotes: { type: ["string", "null"] },
                menuSummary: { type: ["string", "null"] },
                packingItems: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      itemName: { type: "string" },
                      quantity: { type: "number" },
                      unit: { type: "string" },
                      notes: { type: ["string", "null"] },
                    },
                    required: ["itemName", "quantity", "unit", "notes"],
                    additionalProperties: false,
                  },
                },
                confidence: { type: "string" },
                notes: { type: ["string", "null"] },
              },
              required: ["eventName", "clientName", "clientPhone", "clientEmail", "eventDate", "eventTime", "guestCount", "eventType", "orderTotal", "deliveryAddress", "deliveryNotes", "menuSummary", "packingItems", "confidence", "notes"],
              additionalProperties: false,
            },
          },
        },
      });

      const content = response.choices[0]?.message?.content;
      if (!content) throw new Error("No response from AI");

      const extracted = typeof content === "string" ? JSON.parse(content) : content;
      return res.json({ success: true, data: extracted });
    } catch (err: any) {
      console.error("Image extraction error:", err);
      return res.status(500).json({ error: err.message || "Extraction failed" });
    }
  });

  // PDF upload + AI extraction
  app.post("/api/catering/extract-pdf", upload.single("pdf"), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No PDF file provided" });
      }

      // Dynamically import pdf-parse to extract text
      let pdfText = "";
      try {
        const pdfParseModule = await import("pdf-parse");
        const pdfParse = (pdfParseModule as any).default || pdfParseModule;
        const pdfData = await pdfParse(req.file.buffer);
        pdfText = pdfData.text;
      } catch (pdfErr) {
        // If PDF parsing fails, try treating it as an image via base64
        console.warn("PDF text extraction failed, trying as image:", pdfErr);
        const base64 = req.file.buffer.toString("base64");
        const response = await invokeLLM({
          messages: [
            { role: "system", content: EXTRACTION_SYSTEM_PROMPT },
            {
              role: "user",
              content: [
                { type: "text", text: "Extract catering details from this PDF invoice/order document." },
                { type: "image_url", image_url: { url: `data:application/pdf;base64,${base64}`, detail: "high" } },
              ],
            },
          ],
        });
        const content = response.choices[0]?.message?.content;
        return res.json({ success: true, data: typeof content === "string" ? JSON.parse(content) : content });
      }

      if (!pdfText.trim()) {
        return res.status(400).json({ error: "Could not extract text from PDF. Please try uploading as an image instead." });
      }

      const response = await invokeLLM({
        messages: [
          { role: "system", content: EXTRACTION_SYSTEM_PROMPT },
          {
            role: "user",
            content: `Extract all catering event details and packing list items from this invoice/order document text:\n\n${pdfText.substring(0, 8000)}`,
          },
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "catering_extraction",
            strict: true,
            schema: {
              type: "object",
              properties: {
                eventName: { type: ["string", "null"] },
                clientName: { type: ["string", "null"] },
                clientPhone: { type: ["string", "null"] },
                clientEmail: { type: ["string", "null"] },
                eventDate: { type: ["string", "null"] },
                eventTime: { type: ["string", "null"] },
                guestCount: { type: ["number", "null"] },
                eventType: { type: ["string", "null"] },
                orderTotal: { type: ["number", "null"] },
                deliveryAddress: { type: ["string", "null"] },
                deliveryNotes: { type: ["string", "null"] },
                menuSummary: { type: ["string", "null"] },
                packingItems: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      itemName: { type: "string" },
                      quantity: { type: "number" },
                      unit: { type: "string" },
                      notes: { type: ["string", "null"] },
                    },
                    required: ["itemName", "quantity", "unit", "notes"],
                    additionalProperties: false,
                  },
                },
                confidence: { type: "string" },
                notes: { type: ["string", "null"] },
              },
              required: ["eventName", "clientName", "clientPhone", "clientEmail", "eventDate", "eventTime", "guestCount", "eventType", "orderTotal", "deliveryAddress", "deliveryNotes", "menuSummary", "packingItems", "confidence", "notes"],
              additionalProperties: false,
            },
          },
        },
      });

      const content = response.choices[0]?.message?.content;
      if (!content) throw new Error("No response from AI");
      const extracted = typeof content === "string" ? JSON.parse(content) : content;
      return res.json({ success: true, data: extracted });
    } catch (err: any) {
      console.error("PDF extraction error:", err);
      return res.status(500).json({ error: err.message || "PDF extraction failed" });
    }
  });

  // Calendar webhook endpoint — accepts a POST with calendar event JSON
  app.post("/api/catering/import-calendar", async (req, res) => {
    try {
      const payload = req.body;
      if (!payload) {
        return res.status(400).json({ error: "No calendar event data provided" });
      }

      // Convert the calendar payload to a string for AI processing
      const payloadStr = typeof payload === "string" ? payload : JSON.stringify(payload, null, 2);

      const response = await invokeLLM({
        messages: [
          { role: "system", content: EXTRACTION_SYSTEM_PROMPT },
          {
            role: "user",
            content: `Extract catering event details from this calendar event data. The data may be in iCal format, Google Calendar JSON, or a custom webhook payload:\n\n${payloadStr.substring(0, 6000)}`,
          },
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "catering_extraction",
            strict: true,
            schema: {
              type: "object",
              properties: {
                eventName: { type: ["string", "null"] },
                clientName: { type: ["string", "null"] },
                clientPhone: { type: ["string", "null"] },
                clientEmail: { type: ["string", "null"] },
                eventDate: { type: ["string", "null"] },
                eventTime: { type: ["string", "null"] },
                guestCount: { type: ["number", "null"] },
                eventType: { type: ["string", "null"] },
                orderTotal: { type: ["number", "null"] },
                deliveryAddress: { type: ["string", "null"] },
                deliveryNotes: { type: ["string", "null"] },
                menuSummary: { type: ["string", "null"] },
                packingItems: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      itemName: { type: "string" },
                      quantity: { type: "number" },
                      unit: { type: "string" },
                      notes: { type: ["string", "null"] },
                    },
                    required: ["itemName", "quantity", "unit", "notes"],
                    additionalProperties: false,
                  },
                },
                confidence: { type: "string" },
                notes: { type: ["string", "null"] },
              },
              required: ["eventName", "clientName", "clientPhone", "clientEmail", "eventDate", "eventTime", "guestCount", "eventType", "orderTotal", "deliveryAddress", "deliveryNotes", "menuSummary", "packingItems", "confidence", "notes"],
              additionalProperties: false,
            },
          },
        },
      });

      const content = response.choices[0]?.message?.content;
      if (!content) throw new Error("No response from AI");
      const extracted = typeof content === "string" ? JSON.parse(content) : content;
      return res.json({ success: true, data: extracted });
    } catch (err: any) {
      console.error("Calendar import error:", err);
      return res.status(500).json({ error: err.message || "Calendar import failed" });
    }
  });
}
