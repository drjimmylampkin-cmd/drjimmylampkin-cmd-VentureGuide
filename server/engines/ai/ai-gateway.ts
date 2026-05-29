import OpenAI from "openai";
import {
  type AiProvenance,
  degradedAiProvenance,
  disabledAiProvenance,
  liveAiProvenance,
} from "@shared/ai-provenance";
import { getOpenAIApiKey, getOpenAIBaseUrl } from "../../env";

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
  /**
   * When true, suppress the polite disabled-mode body text and return an empty
   * `text`. Callers (e.g. the document engine) can detect `aiMode !== "live"`
   * and respond with their own degraded payload instead of leaking generic copy
   * into a real document body.
   */
  requireLive?: boolean;
}

export interface AiTextResult {
  text: string;
  provenance: AiProvenance;
}

const DEFAULT_MODEL = process.env.OPENAI_MODEL || "gpt-4.1";

const SAFETY_SUFFIX =
  "\n\nReturn practical operational guidance only. Do not fabricate citations, " +
  "legal conclusions, government requirements, fees, deadlines, or source URLs. " +
  "Flag any uncertainty explicitly. If you do not know an answer, say so plainly.";

const STANDARD_WARNING =
  "AI output must be reviewed before use. It is not legal, tax, accounting, or compliance advice.";

let cachedClient: OpenAI | null | undefined;

function getOpenAiClient(): OpenAI | null {
  if (cachedClient !== undefined) return cachedClient;
  const apiKey = getOpenAIApiKey();
  if (!apiKey) {
    cachedClient = null;
    return cachedClient;
  }
  const baseURL = getOpenAIBaseUrl();
  cachedClient = new OpenAI({
    apiKey,
    ...(baseURL ? { baseURL } : {}),
  });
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
    const reason =
      "OPENAI_API_KEY (or AI_INTEGRATIONS_OPENAI_API_KEY) is not configured; AI provider is disabled.";
    return {
      text: input.requireLive
        ? ""
        : "AI generation is unavailable because the AI provider is not configured. " +
          "This response is intentionally non-authoritative and contains no generated " +
          "business, legal, tax, or compliance advice.",
      provenance: disabledAiProvenance(input.purpose, reason),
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
        text: "",
        provenance: degradedAiProvenance({
          purpose: input.purpose,
          provider: "openai",
          model: DEFAULT_MODEL,
          reason: "The AI provider returned an empty response.",
        }),
      };
    }

    return {
      text,
      provenance: liveAiProvenance({
        purpose: input.purpose,
        provider: "openai",
        model: DEFAULT_MODEL,
        confidence: "medium",
        warnings: [STANDARD_WARNING],
      }),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      text: "",
      provenance: degradedAiProvenance({
        purpose: input.purpose,
        provider: "openai",
        model: DEFAULT_MODEL,
        reason: `AI provider request failed: ${message}`,
      }),
    };
  }
}
