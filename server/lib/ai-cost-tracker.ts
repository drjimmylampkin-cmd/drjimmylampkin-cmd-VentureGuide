import { and, gte, isNotNull, sql } from "drizzle-orm";
import { db } from "../db";
import { aiRuns } from "@shared/schema";
import { captureException, captureMessage } from "./observability";

export interface ModelPrice {
  prompt: number;
  completion: number;
}

export interface UsageEntry {
  model: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedCostUsd: number | null;
  priced: boolean;
  timestamp: number;
}

/**
 * Published list prices per 1K tokens. Prices change without notice, so
 * AI_MODEL_PRICING_JSON overrides this table per environment and an unpriced
 * model is reported as unpriced rather than billed at another model's rate.
 */
const DEFAULT_MODEL_COSTS_PER_1K: Record<string, ModelPrice> = {
  "gpt-4.1": { prompt: 0.03, completion: 0.06 },
  "gpt-4o": { prompt: 0.005, completion: 0.015 },
  "gpt-4o-mini": { prompt: 0.00015, completion: 0.0006 },
  "gpt-3.5-turbo": { prompt: 0.0005, completion: 0.0015 },
};

function isModelPrice(value: unknown): value is ModelPrice {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as { prompt?: unknown; completion?: unknown };
  return (
    typeof candidate.prompt === "number" &&
    typeof candidate.completion === "number" &&
    candidate.prompt >= 0 &&
    candidate.completion >= 0
  );
}

let pricingCache: Record<string, ModelPrice> | null = null;

export function modelPricing(): Record<string, ModelPrice> {
  if (pricingCache) return pricingCache;

  const configured = process.env.AI_MODEL_PRICING_JSON?.trim();
  if (!configured) {
    pricingCache = DEFAULT_MODEL_COSTS_PER_1K;
    return pricingCache;
  }

  try {
    const parsed: unknown = JSON.parse(configured);
    if (typeof parsed !== "object" || parsed === null) {
      throw new Error("AI_MODEL_PRICING_JSON must be a JSON object");
    }
    const overrides: Record<string, ModelPrice> = {};
    for (const [model, price] of Object.entries(
      parsed as Record<string, unknown>,
    )) {
      if (!isModelPrice(price)) {
        throw new Error(`AI_MODEL_PRICING_JSON entry "${model}" is invalid`);
      }
      overrides[model] = price;
    }
    pricingCache = { ...DEFAULT_MODEL_COSTS_PER_1K, ...overrides };
  } catch (error) {
    captureException(error, "ai-cost.pricingConfig");
    pricingCache = DEFAULT_MODEL_COSTS_PER_1K;
  }
  return pricingCache;
}

export function resetModelPricingForTests(): void {
  pricingCache = null;
}

export function estimateCostUsd(
  model: string,
  promptTokens: number,
  completionTokens: number,
): number | null {
  const price = modelPricing()[model];
  if (!price) return null;
  return (
    (promptTokens / 1000) * price.prompt +
    (completionTokens / 1000) * price.completion
  );
}

/**
 * Emit a structured cost record. Per-run accounting is persisted with the
 * ai_runs audit row, so this only logs; replica-local totals are never used as
 * the source of truth for spend.
 */
export function trackUsage(
  model: string,
  promptTokens: number,
  completionTokens: number,
): UsageEntry {
  const estimatedCostUsd = estimateCostUsd(model, promptTokens, completionTokens);
  const entry: UsageEntry = {
    model,
    promptTokens,
    completionTokens,
    totalTokens: promptTokens + completionTokens,
    estimatedCostUsd,
    priced: estimatedCostUsd !== null,
    timestamp: Date.now(),
  };

  captureMessage(
    "info",
    "ai.cost",
    `Model=${model} tokens=${entry.totalTokens} cost=${
      estimatedCostUsd === null
        ? "unpriced"
        : `$${estimatedCostUsd.toFixed(6)}`
    }`,
  );

  return entry;
}

export interface CostSummary {
  since: string;
  totalCostUsd: number;
  totalTokens: number;
  requestCount: number;
  unpricedModels: string[];
  byModel: Record<
    string,
    {
      tokens: number;
      promptTokens: number;
      completionTokens: number;
      costUsd: number | null;
      requests: number;
    }
  >;
}

/**
 * Aggregate spend from the ai_runs audit table so the figure covers every
 * replica instead of one process's memory.
 */
export async function getCostSummary(
  since: Date = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
): Promise<CostSummary> {
  const rows = await db
    .select({
      model: aiRuns.model,
      requests: sql<number>`count(*)::int`,
      promptTokens: sql<number>`coalesce(sum(${aiRuns.promptTokens}), 0)::int`,
      completionTokens: sql<number>`coalesce(sum(${aiRuns.completionTokens}), 0)::int`,
      totalTokens: sql<number>`coalesce(sum(${aiRuns.totalTokens}), 0)::int`,
    })
    .from(aiRuns)
    .where(and(gte(aiRuns.createdAt, since), isNotNull(aiRuns.model)))
    .groupBy(aiRuns.model);

  const byModel: CostSummary["byModel"] = {};
  const unpricedModels: string[] = [];
  let totalCostUsd = 0;
  let totalTokens = 0;
  let requestCount = 0;

  for (const row of rows) {
    const model = row.model ?? "unknown";
    const costUsd = estimateCostUsd(
      model,
      row.promptTokens,
      row.completionTokens,
    );
    if (costUsd === null) {
      unpricedModels.push(model);
    } else {
      totalCostUsd += costUsd;
    }
    totalTokens += row.totalTokens;
    requestCount += row.requests;
    byModel[model] = {
      tokens: row.totalTokens,
      promptTokens: row.promptTokens,
      completionTokens: row.completionTokens,
      costUsd,
      requests: row.requests,
    };
  }

  return {
    since: since.toISOString(),
    totalCostUsd,
    totalTokens,
    requestCount,
    unpricedModels,
    byModel,
  };
}
