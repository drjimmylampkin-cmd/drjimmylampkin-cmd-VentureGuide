/**
 * Per-request OpenAI usage tracking.
 *
 * Wraps OpenAI client calls to record:
 *   - prompt + completion token counts (from response.usage)
 *   - estimated dollar cost (table below)
 *   - model + caller + duration
 *
 * Records flow to:
 *   1. The observability layer (captureMessage / metrics snapshot), so
 *      they show up alongside other server events.
 *   2. An in-process counter exposed via `getOpenAICostSnapshot()` that
 *      the /api/metrics endpoint surfaces.
 *
 * Cost rates are best-effort and easy to update when OpenAI revises
 * pricing. They're documented as "estimate" to make that clear.
 *
 * Usage:
 *   const result = await meteredChat({
 *     model: "gpt-4.1",
 *     caller: "agent.naming",
 *     call: (client) => client.chat.completions.create({ ... }),
 *   });
 *
 * For streaming, use `meteredChatStream` and let it observe the final
 * `usage` chunk that gpt-4.x emits when `stream_options.include_usage`
 * is enabled.
 */
import type OpenAI from "openai";
import { captureMessage } from "./observability";
import { withSpan } from "../observability/tracing";

// Per-million-token rates in USD. Order keys longest-prefix-first so
// the table is greppable. Source: openai.com/pricing (Mar 2026).
const COST_PER_MILLION_USD: Record<string, { input: number; output: number }> = {
  "gpt-4o": { input: 2.5, output: 10.0 },
  "gpt-4o-mini": { input: 0.15, output: 0.6 },
  "gpt-4.1": { input: 2.0, output: 8.0 },
  "gpt-4.1-mini": { input: 0.4, output: 1.6 },
  "gpt-4.1-nano": { input: 0.1, output: 0.4 },
  "gpt-4-turbo": { input: 10.0, output: 30.0 },
  "gpt-4": { input: 30.0, output: 60.0 },
  "gpt-3.5-turbo": { input: 0.5, output: 1.5 },
  // Fallback for unknown models — log generously so cost isn't undercounted.
  __default: { input: 5.0, output: 15.0 },
};

function rateFor(model: string) {
  // Longest-prefix match: "gpt-4.1-mini" should match "gpt-4.1-mini" not "gpt-4.1".
  const keys = Object.keys(COST_PER_MILLION_USD)
    .filter((k) => k !== "__default")
    .sort((a, b) => b.length - a.length);
  for (const k of keys) {
    if (model === k || model.startsWith(`${k}-`)) {
      return COST_PER_MILLION_USD[k];
    }
  }
  return COST_PER_MILLION_USD.__default;
}

export interface OpenAIUsageRecord {
  model: string;
  caller: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
  durationMs: number;
  ts: number;
}

// In-process aggregates. Reset is exposed for tests.
let totalCalls = 0;
let totalPromptTokens = 0;
let totalCompletionTokens = 0;
let totalCostUsd = 0;
const recent: OpenAIUsageRecord[] = [];
const RECENT_LIMIT = 100;
// Per-caller breakdown so dashboards can attribute cost.
const byCaller = new Map<
  string,
  { calls: number; promptTokens: number; completionTokens: number; costUsd: number }
>();

function recordUsage(record: OpenAIUsageRecord): void {
  totalCalls += 1;
  totalPromptTokens += record.promptTokens;
  totalCompletionTokens += record.completionTokens;
  totalCostUsd += record.estimatedCostUsd;
  recent.unshift(record);
  if (recent.length > RECENT_LIMIT) recent.length = RECENT_LIMIT;

  const existing = byCaller.get(record.caller) ?? {
    calls: 0,
    promptTokens: 0,
    completionTokens: 0,
    costUsd: 0,
  };
  byCaller.set(record.caller, {
    calls: existing.calls + 1,
    promptTokens: existing.promptTokens + record.promptTokens,
    completionTokens: existing.completionTokens + record.completionTokens,
    costUsd: existing.costUsd + record.estimatedCostUsd,
  });

  captureMessage("info", "openai.usage", "openai call", {
    model: record.model,
    caller: record.caller,
    promptTokens: record.promptTokens,
    completionTokens: record.completionTokens,
    durationMs: record.durationMs,
    estimatedCostUsd: Number(record.estimatedCostUsd.toFixed(6)),
  });
}

function computeCost(model: string, promptTokens: number, completionTokens: number) {
  const rate = rateFor(model);
  return (
    (promptTokens / 1_000_000) * rate.input +
    (completionTokens / 1_000_000) * rate.output
  );
}

export interface MeteredChatOptions {
  model: string;
  caller: string;
  call: (client: OpenAI) => Promise<OpenAI.Chat.Completions.ChatCompletion>;
  client: OpenAI;
}

export async function meteredChat({
  model,
  caller,
  call,
  client,
}: MeteredChatOptions): Promise<OpenAI.Chat.Completions.ChatCompletion> {
  return withSpan(
    `openai.chat.${caller}`,
    async (span) => {
      span?.setAttribute("openai.model", model);
      span?.setAttribute("openai.caller", caller);

      const start = Date.now();
      const response = await call(client);
      const durationMs = Date.now() - start;
      const usage = response.usage;
      const promptTokens = usage?.prompt_tokens ?? 0;
      const completionTokens = usage?.completion_tokens ?? 0;
      const estimatedCostUsd = computeCost(model, promptTokens, completionTokens);

      recordUsage({
        model,
        caller,
        promptTokens,
        completionTokens,
        totalTokens: promptTokens + completionTokens,
        estimatedCostUsd,
        durationMs,
        ts: Date.now(),
      });

      span?.setAttribute("openai.prompt_tokens", promptTokens);
      span?.setAttribute("openai.completion_tokens", completionTokens);
      span?.setAttribute("openai.estimated_cost_usd", estimatedCostUsd);
      return response;
    },
  );
}

/**
 * Streaming variant. Wraps the openai.chat.completions.create() stream
 * iterator and observes the final chunk's `usage` field (present when
 * the caller passes `stream_options: { include_usage: true }`).
 *
 * Returns the original async iterator unchanged so streaming consumers
 * keep working.
 */
export interface MeteredChatStreamOptions {
  model: string;
  caller: string;
  stream: AsyncIterable<OpenAI.Chat.Completions.ChatCompletionChunk>;
}

export async function* meteredChatStream({
  model,
  caller,
  stream,
}: MeteredChatStreamOptions): AsyncIterable<OpenAI.Chat.Completions.ChatCompletionChunk> {
  const start = Date.now();
  let promptTokens = 0;
  let completionTokens = 0;

  for await (const chunk of stream) {
    if (chunk.usage) {
      promptTokens = chunk.usage.prompt_tokens ?? promptTokens;
      completionTokens = chunk.usage.completion_tokens ?? completionTokens;
    }
    yield chunk;
  }

  const durationMs = Date.now() - start;
  const estimatedCostUsd = computeCost(model, promptTokens, completionTokens);
  recordUsage({
    model,
    caller,
    promptTokens,
    completionTokens,
    totalTokens: promptTokens + completionTokens,
    estimatedCostUsd,
    durationMs,
    ts: Date.now(),
  });
}

export interface OpenAICostSnapshot {
  totalCalls: number;
  totalPromptTokens: number;
  totalCompletionTokens: number;
  totalCostUsd: number;
  byCaller: Record<
    string,
    { calls: number; promptTokens: number; completionTokens: number; costUsd: number }
  >;
  recent: OpenAIUsageRecord[];
}

export function getOpenAICostSnapshot(): OpenAICostSnapshot {
  return {
    totalCalls,
    totalPromptTokens,
    totalCompletionTokens,
    totalCostUsd: Number(totalCostUsd.toFixed(6)),
    byCaller: Object.fromEntries(
      Array.from(byCaller.entries()).map(([k, v]) => [
        k,
        { ...v, costUsd: Number(v.costUsd.toFixed(6)) },
      ]),
    ),
    recent: recent.slice(0, 25),
  };
}

/** Test-only reset. */
export function resetOpenAICostSnapshot(): void {
  totalCalls = 0;
  totalPromptTokens = 0;
  totalCompletionTokens = 0;
  totalCostUsd = 0;
  recent.length = 0;
  byCaller.clear();
}
