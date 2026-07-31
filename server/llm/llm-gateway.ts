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

async function generateLLMTextInner(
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

export interface LLMStreamOutcome extends LLMTextResult {
  /** True when the provider was reached and produced streamed output. */
  streamed: boolean;
  /** Set when the request never reached the provider or was cut short. */
  failureCode?: "disabled" | "quota_exceeded" | "timeout" | "provider_error";
}

const STREAM_TIMEOUT_MS = 60_000;

/**
 * Streaming counterpart of generateLLMText. Chat runs through the same policy
 * injection, quota reservation, audit trail, and provenance as every other
 * model call; only the transport differs.
 */
export async function streamLLMText(
  input: LLMTextInput,
  onDelta: (delta: string) => void,
): Promise<LLMStreamOutcome> {
  const { recordAiRun } = await import("../services/ai-run.service");
  const {
    releaseAiQuota,
    reserveAiQuota,
    settleAiUsage,
  } = await import("../services/ai/ai-quota.service");

  const model = process.env.OPENAI_MODEL || "gpt-4.1";
  const startedAt = Date.now();

  const fail = async (
    failureCode: NonNullable<LLMStreamOutcome["failureCode"]>,
    reason: string,
  ): Promise<LLMStreamOutcome> => {
    const outcome: LLMStreamOutcome = {
      text: "",
      streamed: false,
      failureCode,
      provenance:
        failureCode === "disabled"
          ? disabledAiProvenance(input.purpose, reason)
          : degradedAiProvenance({
              purpose: input.purpose,
              provider: "openai",
              model,
              reason,
            }),
    };
    await recordAiRun({
      request: { purpose: input.purpose, messages: input.messages },
      result: outcome,
      metadata: { source: "llm-gateway.stream", failureCode },
      error: reason,
    });
    return outcome;
  };

  const client = resolveClient();
  if (!client) {
    return fail(
      "disabled",
      "OPENAI_API_KEY (or AI_INTEGRATIONS_OPENAI_API_KEY) is not configured.",
    );
  }

  let reserved = false;
  if (input.userId) {
    const reservation = await reserveAiQuota(input.userId);
    if (!reservation.reserved) {
      return fail(
        "quota_exceeded",
        reservation.reason ?? "AI quota exceeded.",
      );
    }
    reserved = true;
  }

  const releaseIfReserved = async () => {
    if (reserved && input.userId) {
      await releaseAiQuota(input.userId);
      reserved = false;
    }
  };

  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), STREAM_TIMEOUT_MS);
  let text = "";
  try {
    const stream = await client.chat.completions.create(
      {
        model,
        temperature: input.temperature ?? 0.3,
        max_tokens: input.maxTokens ?? 1024,
        messages: injectPolicy(input.messages),
        stream: true,
        stream_options: { include_usage: true },
      },
      { signal: abort.signal },
    );

    let usage: LLMTextResult["usage"];
    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta?.content ?? "";
      if (delta) {
        text += delta;
        onDelta(delta);
      }
      if (chunk.usage) {
        usage = {
          inputTokens: chunk.usage.prompt_tokens,
          outputTokens: chunk.usage.completion_tokens,
          totalTokens: chunk.usage.total_tokens,
        };
      }
    }

    const outcome: LLMStreamOutcome = {
      text,
      streamed: true,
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
      ...(usage ? { usage } : {}),
    };

    await recordAiRun({
      request: { purpose: input.purpose, messages: input.messages },
      result: outcome,
      metadata: { source: "llm-gateway.stream" },
    });

    if (input.userId) {
      reserved = false;
      await settleAiUsage(
        input.userId,
        usage?.totalTokens ?? Math.ceil(text.length / 4),
      );
    }

    return outcome;
  } catch (error) {
    await releaseIfReserved();
    const aborted = error instanceof Error && error.name === "AbortError";
    return fail(
      aborted ? "timeout" : "provider_error",
      aborted
        ? "LLM streaming request timed out."
        : error instanceof Error
          ? error.message
          : "LLM provider request failed.",
    );
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Centralised LLM call. Every engine and agent should route through this
 * function so global policy, provenance, latency, and usage stats stay
 * consistent across the codebase. Each call is also persisted to
 * ai_runs so admins have an audit trail of provider/model/mode, token
 * usage, latency, and warnings for every invocation.
 *
 * Auditing is best-effort — recordAiRun() swallows its own failures
 * via captureException, so a logging fault never blocks the live AI
 * path.
 */
export async function generateLLMText(
  input: LLMTextInput,
): Promise<LLMTextResult> {
  // Lazy-import to avoid a circular dep through services that may pull
  // the gateway directly. The gateway is the most-imported AI module,
  // so keeping it import-free at module load matters.
  const { recordAiRun } = await import("../services/ai-run.service");

  // Per-user AI cost control. A quota stop is treated like any other
  // non-live outcome: a degraded result is returned and logged to ai_runs
  // rather than throwing, so callers degrade gracefully.
  if (input.userId) {
    const { reserveAiQuota } = await import("../services/ai/ai-quota.service");
    const reservation = await reserveAiQuota(input.userId);
    if (!reservation.reserved) {
      const reason = reservation.reason ?? "AI quota exceeded.";
      const model = process.env.OPENAI_MODEL || "gpt-4.1";
      const result: LLMTextResult = {
        text: "",
        provenance: degradedAiProvenance({
          purpose: input.purpose,
          provider: "openai",
          model,
          reason,
        }),
      };
      await recordAiRun({
        request: { purpose: input.purpose, messages: input.messages },
        result,
        metadata: { source: "llm-gateway", quotaExceeded: true },
        error: reason,
      });
      return result;
    }
  }

  const result = await generateLLMTextInner(input);
  await recordAiRun({
    request: {
      purpose: input.purpose,
      messages: input.messages,
    },
    result,
    metadata: { source: "llm-gateway" },
    error:
      result.provenance.aiMode !== "live"
        ? result.provenance.warnings.join("; ") || undefined
        : undefined,
  });

  if (input.userId) {
    const { releaseAiQuota, settleAiUsage } = await import(
      "../services/ai/ai-quota.service"
    );
    if (result.provenance.aiMode === "live") {
      await settleAiUsage(input.userId, result.usage?.totalTokens ?? 0);
    } else {
      await releaseAiQuota(input.userId);
    }
  }

  return result;
}
