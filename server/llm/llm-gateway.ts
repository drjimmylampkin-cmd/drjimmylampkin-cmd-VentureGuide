import OpenAI from "openai";
import { getOpenAIApiKey, getOpenAIBaseUrl } from "../env";
import {
  type AiProvenance,
  degradedAiProvenance,
  disabledAiProvenance,
  liveAiProvenance,
} from "@shared/ai-provenance";
import type { LLMTextInput, LLMTextResult } from "./llm-types";
import { appendGlobalAiPolicy } from "./prompt-policy";

let openaiClient: OpenAI | null | undefined;

function resolveClient(): OpenAI | null {
  if (openaiClient !== undefined) return openaiClient;
  const apiKey = getOpenAIApiKey();
  if (!apiKey) {
    openaiClient = null;
    return openaiClient;
  }
  const baseURL = getOpenAIBaseUrl();
  openaiClient = new OpenAI({
    apiKey,
    ...(baseURL ? { baseURL } : {}),
  });
  return openaiClient;
}

/**
 * Reset the memoised client between tests. Not for production code.
 */
export function resetLLMGatewayForTests(): void {
  openaiClient = undefined;
}

export interface LLMStatus {
  configured: boolean;
  provider: string | null;
  model: string;
  baseUrlConfigured: boolean;
}

export function getLLMStatus(): LLMStatus {
  const apiKey = getOpenAIApiKey();
  return {
    configured: Boolean(apiKey),
    provider: apiKey ? "openai" : null,
    model: process.env.OPENAI_MODEL || "gpt-4.1",
    baseUrlConfigured: Boolean(getOpenAIBaseUrl()),
  };
}

function injectPolicy(messages: LLMTextInput["messages"]): LLMTextInput["messages"] {
  if (messages.length > 0 && messages[0].role === "system") {
    return [
      { ...messages[0], content: appendGlobalAiPolicy(messages[0].content) },
      ...messages.slice(1),
    ];
  }
  return [
    {
      role: "system",
      content: appendGlobalAiPolicy(
        "You are VentureGuide's assistant. Follow the policy below.",
      ),
    },
    ...messages,
  ];
}

function disabledResult(
  purpose: LLMTextInput["purpose"],
  requireLive: boolean,
): LLMTextResult {
  const reason =
    "OPENAI_API_KEY (or AI_INTEGRATIONS_OPENAI_API_KEY) is not configured.";
  return {
    text: requireLive
      ? ""
      : "AI generation is unavailable. This response is intentionally non-authoritative.",
    provenance: disabledAiProvenance(purpose, reason),
  };
}

function emptyResult(
  purpose: LLMTextInput["purpose"],
  model: string,
): LLMTextResult {
  return {
    text: "",
    provenance: degradedAiProvenance({
      purpose,
      provider: "openai",
      model,
      reason: "LLM provider returned empty output.",
    }) satisfies AiProvenance,
  };
}

/**
 * Centralised LLM call. Every engine and agent should route through this
 * function so global policy, provenance, latency, and usage stats stay
 * consistent across the codebase.
 */
export async function generateLLMText(
  input: LLMTextInput,
): Promise<LLMTextResult> {
  const startedAt = Date.now();
  const client = resolveClient();
  const model = process.env.OPENAI_MODEL || "gpt-4.1";

  if (!client) {
    return disabledResult(input.purpose, Boolean(input.requireLive));
  }

  const messages = injectPolicy(input.messages);

  try {
    const completion = await client.chat.completions.create({
      model,
      temperature: input.temperature ?? 0.3,
      max_tokens: input.maxTokens ?? 1200,
      response_format: input.jsonMode ? { type: "json_object" } : undefined,
      messages,
    });

    const text = completion.choices[0]?.message?.content?.trim() ?? "";
    if (!text) {
      return emptyResult(input.purpose, model);
    }

    return {
      text,
      provenance: liveAiProvenance({
        provider: "openai",
        model,
        purpose: input.purpose,
        latencyMs: Date.now() - startedAt,
        confidence: "medium",
        warnings: [
          "AI output is informational and must be reviewed before reliance. It is not legal, tax, accounting, or compliance advice.",
        ],
      }),
      usage: {
        inputTokens: completion.usage?.prompt_tokens,
        outputTokens: completion.usage?.completion_tokens,
        totalTokens: completion.usage?.total_tokens,
      },
    };
  } catch (error) {
    return {
      text: "",
      provenance: degradedAiProvenance({
        purpose: input.purpose,
        provider: "openai",
        model,
        reason:
          error instanceof Error
            ? error.message
            : "LLM provider request failed.",
      }),
    };
  }
}
