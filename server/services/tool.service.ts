/**
 * Tool service — business name generation logic, fully extracted from route
 * handler so it can be tested and reused independently.
 */
import { z } from "zod";
import { openai } from "./conversation.service";
import { meteredChat } from "../lib/openai-metering";

const SYSTEM_PROMPT = `You are a business naming expert for VentureGuide, a business formation platform. Generate business name suggestions that follow these strict rules:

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

const ALLOWED_SUFFIXES = [
  "Management", "Consulting", "Logistics", "Enterprises",
  "Solutions", "Group", "Partners", "Holdings", "LLC",
];

const HIGH_RISK_TERMS = [
  "cannabis", "crypto", "gambling", "firearms", "adult",
  "cbd", "thc", "bitcoin", "casino", "dispensary",
];

const outputSchema = z.array(
  z.object({
    name: z.string().min(1),
    risk: z.enum(["low", "medium"]),
    explanation: z.string().min(1),
  }),
).min(5);

export interface NameGeneratorInput {
  industry: string;
  keywords?: string;
  state?: string;
  entityType?: "LLC" | "Corporation" | "Both";
}

export interface NameSuggestion {
  name: string;
  risk: "low" | "medium";
  explanation: string;
}

export const toolService = {
  async generateBusinessNames(input: NameGeneratorInput): Promise<NameSuggestion[]> {
    let userPrompt = `Generate 8 business name suggestions for someone in the ${input.industry} industry.`;
    if (input.keywords) userPrompt += ` They want to incorporate these keywords or themes: ${input.keywords}.`;
    if (input.state) userPrompt += ` The business will be registered in ${input.state}.`;
    if (input.entityType && input.entityType !== "Both") {
      userPrompt += ` The entity type will be ${input.entityType}.`;
    }

    const completion = await meteredChat({
      model: "gpt-4.1",
      caller: "tool.naming",
      client: openai,
      call: (c) =>
        c.chat.completions.create({
          model: "gpt-4.1",
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: userPrompt },
          ],
          temperature: 0.8,
          max_tokens: 1500,
        }),
    });

    const raw = completion.choices[0]?.message?.content?.trim() ?? "[]";
    const cleaned = raw.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();

    let jsonData: unknown;
    try {
      jsonData = JSON.parse(cleaned);
    } catch {
      throw new Error("AI returned non-JSON output");
    }

    const parsed = outputSchema.safeParse(jsonData);
    if (!parsed.success) {
      throw new Error("AI returned invalid name suggestions");
    }

    const filtered = parsed.data.filter((s) => {
      const lower = s.name.toLowerCase();
      if (HIGH_RISK_TERMS.some((t) => lower.includes(t))) return false;
      return ALLOWED_SUFFIXES.some((suf) => s.name.endsWith(` ${suf}`));
    });

    if (filtered.length < 5) {
      throw new Error("AI returned too few valid name suggestions");
    }

    return filtered.slice(0, 10);
  },
};
