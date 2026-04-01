import type { Express, Request, Response } from "express";
import { z } from "zod";
import { getOpenAIClient } from "./conversations";

const nameGeneratorSchema = z.object({
  industry: z.string().min(1, "Industry is required"),
  keywords: z.string().optional(),
  state: z.string().optional(),
  entityType: z.enum(["LLC", "Corporation", "Both"]).optional(),
});

const NAME_GENERATOR_PROMPT = `You are a business naming expert for VentureGuide, a business formation platform. Generate business name suggestions that follow these strict rules:

NAMING RULES:
1. Names MUST be low-risk and generic — avoid anything suggesting regulated or high-risk industries (gambling, crypto, cannabis, firearms, adult content, etc.)
2. Names MUST end with one of these exact suffixes: Management, Consulting, Logistics, Enterprises, Solutions, Group, Partners, Holdings, LLC
3. Names should sound professional and trustworthy for banking, payment processing, and merchant account approval
4. Names should be easy to spell, pronounce, and remember
5. Do NOT use names that are too similar to famous brands or trademarked terms
6. Names should be broad enough to not limit future business pivots

For each name, provide:
- The full business name (including suffix)
- A risk rating: "low" (generic, safe for banking) or "medium" (slightly more specific but still acceptable)
- A brief explanation (1 sentence) of why this name works

Return EXACTLY a JSON array with 8 name suggestions. Each object must have these exact fields:
- "name": string (the full business name)
- "risk": "low" or "medium"
- "explanation": string (why this name is a good choice)

Return ONLY the JSON array, no markdown, no extra text.`;

export function registerToolRoutes(app: Express): void {
  app.post("/api/tools/name-generator", async (req: Request, res: Response) => {
    try {
      const parsed = nameGeneratorSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid request", details: parsed.error.issues });
      }

      const { industry, keywords, state, entityType } = parsed.data;
      const openai = getOpenAIClient();
      if (!openai) {
        return res.status(503).json({
          error: "AI service unavailable",
          details: "OPENAI_API_KEY (or AI_INTEGRATIONS_OPENAI_API_KEY) is not configured.",
        });
      }

      let userPrompt = `Generate 8 business name suggestions for someone in the ${industry} industry.`;
      if (keywords) userPrompt += ` They want to incorporate these keywords or themes: ${keywords}.`;
      if (state) userPrompt += ` The business will be registered in ${state}.`;
      if (entityType && entityType !== "Both") userPrompt += ` The entity type will be ${entityType}.`;

      const completion = await openai.chat.completions.create({
        model: "gpt-4.1",
        messages: [
          { role: "system", content: NAME_GENERATOR_PROMPT },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.8,
        max_tokens: 1500,
      });

      const raw = completion.choices[0]?.message?.content?.trim() || "[]";
      const cleaned = raw.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();

      let jsonData: unknown;
      try {
        jsonData = JSON.parse(cleaned);
      } catch {
        console.error("AI returned non-JSON output:", cleaned.slice(0, 200));
        return res.status(502).json({ error: "AI returned an unexpected format. Please try again." });
      }

      const nameSchema = z.array(z.object({
        name: z.string().min(1),
        risk: z.enum(["low", "medium"]),
        explanation: z.string().min(1),
      })).min(5);

      const parsed2 = nameSchema.safeParse(jsonData);
      if (!parsed2.success) {
        console.error("AI output validation failed:", parsed2.error);
        return res.status(502).json({ error: "AI returned invalid name suggestions. Please try again." });
      }

      const ALLOWED_SUFFIXES = ["Management", "Consulting", "Logistics", "Enterprises", "Solutions", "Group", "Partners", "Holdings", "LLC"];
      const HIGH_RISK_TERMS = ["cannabis", "crypto", "gambling", "firearms", "adult", "cbd", "thc", "bitcoin", "casino", "dispensary"];

      const filtered = parsed2.data.filter((s) => {
        const lower = s.name.toLowerCase();
        if (HIGH_RISK_TERMS.some((t) => lower.includes(t))) return false;
        return ALLOWED_SUFFIXES.some((suf) => s.name.endsWith(` ${suf}`));
      });

      if (filtered.length < 5) {
        return res.status(502).json({ error: "AI returned too few valid name suggestions. Please try again." });
      }

      const names = filtered.slice(0, 10);

      res.json({ data: names });
    } catch (error) {
      console.error("Error generating business names:", error);
      res.status(500).json({ error: "Failed to generate business names. Please try again." });
    }
  });
}
