import { z } from "zod";
import { generateLLMText } from "../../llm/llm-gateway";
import type { AiProvenance } from "@shared/ai-provenance";

export const nameGeneratorInputSchema = z.object({
  industry: z.string().min(1, "Industry is required"),
  keywords: z.string().optional(),
  state: z.string().optional(),
  entityType: z.enum(["LLC", "Corporation", "Both"]).optional(),
  nameStyle: z.string().max(80).optional(),
});

export type NameGeneratorInput = z.infer<typeof nameGeneratorInputSchema>;

export const nameSuggestionSchema = z.object({
  name: z.string().min(1),
  risk: z.enum(["low", "medium"]),
  explanation: z.string().min(1),
});

export type NameSuggestion = z.infer<typeof nameSuggestionSchema>;

export interface NameGenerationResult {
  suggestions: NameSuggestion[];
  provenance: AiProvenance;
  warnings: string[];
}

export class NameGeneratorError extends Error {
  status: number;
  details?: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.name = "NameGeneratorError";
    this.status = status;
    this.details = details;
  }
}

const NAME_GENERATOR_PROMPT = `You are VentureGuide's naming assistant for new entrepreneurs.
Return only valid JSON as an array of objects with this exact shape:
[{"name":"Example Management LLC","risk":"low","explanation":"Why it works"}]

Rules:
- Provide 8 options.
- Favor practical, low-risk names suitable for business formation.
- Avoid trademarks, celebrity names, and heavily regulated/high-risk wording.
- Prefer endings like Management, Consulting, Solutions, Holdings, Group, Partners, Enterprises, or LLC.
- Keep the explanations short, practical, and plain-English.`;

const ALLOWED_SUFFIXES = [
  "Management",
  "Consulting",
  "Logistics",
  "Enterprises",
  "Solutions",
  "Group",
  "Partners",
  "Holdings",
  "LLC",
];

const HIGH_RISK_TERMS = [
  "cannabis",
  "crypto",
  "gambling",
  "firearms",
  "adult",
  "cbd",
  "thc",
  "bitcoin",
  "casino",
  "dispensary",
];

export function buildUserPrompt(
  input: NameGeneratorInput,
  isPro: boolean,
): string {
  let prompt = `Generate 8 business name suggestions for someone in the ${input.industry} industry.`;
  if (input.keywords) {
    prompt += ` They want to incorporate these keywords or themes: ${input.keywords}.`;
  }
  if (input.state) {
    prompt += ` The business will be registered in ${input.state}.`;
  }
  if (input.entityType && input.entityType !== "Both") {
    prompt += ` The entity type will be ${input.entityType}.`;
  }
  if (input.nameStyle && isPro) {
    prompt += ` Preferred naming style: ${input.nameStyle}.`;
  }
  return prompt;
}

function parseJsonArray(raw: string): unknown {
  const cleaned = raw
    .replace(/```json\n?/g, "")
    .replace(/```\n?/g, "")
    .trim();
  return JSON.parse(cleaned);
}

export function filterNameSuggestions(
  suggestions: NameSuggestion[],
): NameSuggestion[] {
  return suggestions.filter((suggestion) => {
    const lower = suggestion.name.toLowerCase();
    if (HIGH_RISK_TERMS.some((term) => lower.includes(term))) return false;
    return ALLOWED_SUFFIXES.some((suffix) =>
      suggestion.name.endsWith(` ${suffix}`),
    );
  });
}

export async function generateBusinessNames(input: {
  data: NameGeneratorInput;
  isPro: boolean;
  userId?: string;
}): Promise<NameGenerationResult> {
  const aiResult = await generateLLMText({
    purpose: "business_naming",
    messages: [
      { role: "system", content: NAME_GENERATOR_PROMPT },
      { role: "user", content: buildUserPrompt(input.data, input.isPro) },
    ],
    temperature: 0.8,
    maxTokens: 1500,
    requireLive: true,
    userId: input.userId,
  });

  if (aiResult.provenance.aiMode !== "live" || !aiResult.text) {
    return {
      suggestions: [],
      provenance: aiResult.provenance,
      warnings: ["Business name generation is unavailable."],
    };
  }

  let parsedJson: unknown;
  try {
    parsedJson = parseJsonArray(aiResult.text);
  } catch {
    throw new NameGeneratorError(
      502,
      "AI returned an unexpected format. Please try again.",
    );
  }

  const parsedSuggestions = z
    .array(nameSuggestionSchema)
    .min(5)
    .safeParse(parsedJson);
  if (!parsedSuggestions.success) {
    throw new NameGeneratorError(
      502,
      "AI returned invalid name suggestions. Please try again.",
      parsedSuggestions.error.flatten(),
    );
  }

  const filtered = filterNameSuggestions(parsedSuggestions.data).slice(0, 10);
  if (filtered.length < 5) {
    throw new NameGeneratorError(
      502,
      "AI returned too few valid name suggestions. Please try again.",
    );
  }

  return {
    suggestions: filtered,
    provenance: aiResult.provenance,
    warnings: [
      "Run trademark, domain, and Secretary of State availability checks before using a name.",
    ],
  };
}
