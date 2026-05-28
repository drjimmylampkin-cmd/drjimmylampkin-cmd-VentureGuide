import OpenAI from "openai";
import {
  type AiProvenance,
  degradedAiProvenance,
  disabledAiProvenance,
  liveAiProvenance,
} from "@shared/ai-provenance";

export type AiPurpose =
  | "business_naming"
  | "chat"
  | "document_generation"
  | "compliance_explanation"
  | "funding_recommendation"
  | "resource_discovery";

export interface GenerateTextInput {
  system: string;
  user: string;
  temperature?: number;
  maxTokens?: number;
  purpose: AiPurpose;
}

export interface AiTextResult {
  text: string;
  provenance: AiProvenance;
}

const DEFAULT_MODEL = process.env.OPENAI_MODEL || "gpt-4o-mini";

const SAFETY_SUFFIX =
  "\n\nReturn practical operational guidance only. Do not fabricate citations, " +
  "legal conclusions, government requirements, fees, deadlines, or source URLs. " +
  "Flag any uncertainty explicitly. If you do not know an answer, say so plainly.";

const STANDARD_WARNING =
  "AI output must be reviewed before use. It is not legal, tax, accounting, or compliance advice.";

let cachedClient: OpenAI | null | undefined;

function getOpenAiClient(): OpenAI | null {
  if (cachedClient !== undefined) return cachedClient;
  if (!process.env.OPENAI_API_KEY) {
    cachedClient = null;
    return cachedClient;
  }
  cachedClient = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  return cachedClient;
}

/**
 * Reset memoised client. Exported for tests that mutate
 * `process.env.OPENAI_API_KEY` between cases.
 */
export function resetAiGatewayForTests(): void {
  cachedClient = undefined;
}

export async function generateAiText(
  input: GenerateTextInput,
): Promise<AiTextResult> {
  const client = getOpenAiClient();
  if (!client) {
    return {
      text:
        "AI generation is unavailable because OPENAI_API_KEY is not configured. " +
        "This response is intentionally non-authoritative and contains no generated " +
        "business, legal, tax, or compliance advice.",
      provenance: disabledAiProvenance(
        "OPENAI_API_KEY is not configured; AI provider is disabled.",
      ),
    };
  }

  try {
    const completion = await client.chat.completions.create({
      model: DEFAULT_MODEL,
      temperature: input.temperature ?? 0.4,
      max_tokens: input.maxTokens ?? 900,
      messages: [
        { role: "system", content: input.system + SAFETY_SUFFIX },
        { role: "user", content: input.user },
      ],
    });

    const text = completion.choices[0]?.message?.content?.trim();
    if (!text) {
      return {
        text: "AI provider returned no content.",
        provenance: degradedAiProvenance({
          provider: "openai",
          model: DEFAULT_MODEL,
          reason: "The AI provider returned an empty response.",
        }),
      };
    }

    return {
      text,
      provenance: liveAiProvenance({
        provider: "openai",
        model: DEFAULT_MODEL,
        confidence: "medium",
        warnings: [STANDARD_WARNING],
      }),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      text:
        "The AI provider could not be reached. No generated guidance is available for this request.",
      provenance: degradedAiProvenance({
        provider: "openai",
        model: DEFAULT_MODEL,
        reason: `AI provider request failed: ${message}`,
      }),
    };
  }
}
