import crypto from "node:crypto";
import { db } from "../db";
import { aiRuns } from "@shared/schema";
import type { LLMTextInput, LLMTextResult } from "../llm/llm-types";
import { captureException } from "../lib/observability";

function hashText(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export interface RecordAiRunInput {
  userId?: string | null;
  request: Pick<LLMTextInput, "purpose" | "messages">;
  result: LLMTextResult;
  metadata?: Record<string, unknown>;
  error?: string;
}

/**
 * Persist an audit row for an AI call. Failures here must NEVER propagate
 * — auditing should be best-effort so it can't take down a live AI
 * response path.
 */
export async function recordAiRun(input: RecordAiRunInput): Promise<void> {
  try {
    const joinedInput = input.request.messages
      .map((m) => `${m.role}:${m.content}`)
      .join("\n");

    await db.insert(aiRuns).values({
      userId: input.userId ?? null,
      purpose: input.request.purpose,
      provider: input.result.provenance.provider ?? null,
      model: input.result.provenance.model ?? null,
      aiMode: input.result.provenance.aiMode,
      status: input.error ? "failed" : "completed",
      inputHash: hashText(joinedInput),
      outputHash: input.result.text ? hashText(input.result.text) : null,
      promptTokens: input.result.usage?.inputTokens ?? null,
      completionTokens: input.result.usage?.outputTokens ?? null,
      totalTokens: input.result.usage?.totalTokens ?? null,
      latencyMs: input.result.provenance.latencyMs ?? null,
      warnings: input.result.provenance.warnings ?? [],
      metadata: input.metadata ?? {},
      error: input.error ?? null,
    });
  } catch (error) {
    captureException(error, "ai-run.service.record");
  }
}
