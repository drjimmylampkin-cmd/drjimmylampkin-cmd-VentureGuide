import { captureMessage } from "./observability";

interface UsageEntry {
  model: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
  timestamp: number;
}

const MODEL_COSTS_PER_1K: Record<string, { prompt: number; completion: number }> = {
  "gpt-4.1": { prompt: 0.03, completion: 0.06 },
  "gpt-4o": { prompt: 0.005, completion: 0.015 },
  "gpt-4o-mini": { prompt: 0.00015, completion: 0.0006 },
  "gpt-3.5-turbo": { prompt: 0.0005, completion: 0.0015 },
};

const usageLog: UsageEntry[] = [];
let totalCostUsd = 0;

export function trackUsage(
  model: string,
  promptTokens: number,
  completionTokens: number,
): UsageEntry {
  const costs = MODEL_COSTS_PER_1K[model] ?? MODEL_COSTS_PER_1K["gpt-4.1"];
  const estimatedCostUsd =
    (promptTokens / 1000) * costs.prompt +
    (completionTokens / 1000) * costs.completion;

  const entry: UsageEntry = {
    model,
    promptTokens,
    completionTokens,
    totalTokens: promptTokens + completionTokens,
    estimatedCostUsd,
    timestamp: Date.now(),
  };

  usageLog.push(entry);
  totalCostUsd += estimatedCostUsd;

  if (usageLog.length > 10_000) {
    usageLog.splice(0, usageLog.length - 5_000);
  }

  captureMessage("info", "ai.cost", `Model=${model} tokens=${entry.totalTokens} cost=$${estimatedCostUsd.toFixed(6)}`);

  return entry;
}

export function getCostSummary(): {
  totalCostUsd: number;
  totalTokens: number;
  requestCount: number;
  byModel: Record<string, { tokens: number; costUsd: number; requests: number }>;
} {
  const byModel: Record<string, { tokens: number; costUsd: number; requests: number }> = {};
  let totalTokens = 0;

  for (const entry of usageLog) {
    totalTokens += entry.totalTokens;
    if (!byModel[entry.model]) {
      byModel[entry.model] = { tokens: 0, costUsd: 0, requests: 0 };
    }
    byModel[entry.model].tokens += entry.totalTokens;
    byModel[entry.model].costUsd += entry.estimatedCostUsd;
    byModel[entry.model].requests += 1;
  }

  return { totalCostUsd, totalTokens, requestCount: usageLog.length, byModel };
}
