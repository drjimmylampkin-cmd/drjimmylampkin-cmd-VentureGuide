import { and, eq, sql } from "drizzle-orm";
import { db } from "../../db";
import { aiUsageQuotas, type AiUsageQuota } from "@shared/schema";
import { captureException } from "../../lib/observability";

const DEFAULT_MAX_REQUESTS = Number(process.env.AI_DAILY_MAX_REQUESTS ?? "200");
const DEFAULT_MAX_TOKENS = Number(process.env.AI_DAILY_MAX_TOKENS ?? "500000");

export interface AiQuotaCheck {
  allowed: boolean;
  reason?: string;
  quota?: AiUsageQuota;
}

/** Current daily period key, e.g. "2026-06-02". */
export function currentQuotaPeriod(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Fetch the quota row for a user/period, creating it with default limits if
 * one does not exist yet. Uses an upsert so concurrent first-calls don't race.
 */
export async function getOrCreateQuota(
  userId: string,
  period: string = currentQuotaPeriod(),
): Promise<AiUsageQuota> {
  const [existing] = await db
    .select()
    .from(aiUsageQuotas)
    .where(
      and(eq(aiUsageQuotas.userId, userId), eq(aiUsageQuotas.period, period)),
    )
    .limit(1);

  if (existing) return existing;

  const [created] = await db
    .insert(aiUsageQuotas)
    .values({
      userId,
      period,
      maxRequests: DEFAULT_MAX_REQUESTS,
      maxTokens: DEFAULT_MAX_TOKENS,
    })
    .onConflictDoUpdate({
      target: [aiUsageQuotas.userId, aiUsageQuotas.period],
      set: { updatedAt: new Date() },
    })
    .returning();

  return created;
}

/**
 * Non-throwing quota check. Returns whether the next request is allowed and,
 * if not, a human-readable reason suitable for AI provenance warnings.
 */
export async function checkAiQuota(
  userId: string,
  period: string = currentQuotaPeriod(),
): Promise<AiQuotaCheck> {
  const quota = await getOrCreateQuota(userId, period);

  if (quota.usedRequests >= quota.maxRequests) {
    return { allowed: false, reason: "AI request quota exceeded.", quota };
  }

  if (quota.usedTokens >= quota.maxTokens) {
    return { allowed: false, reason: "AI token quota exceeded.", quota };
  }

  return { allowed: true, quota };
}

export interface AiQuotaReservation {
  reserved: boolean;
  reason?: string;
  quota?: AiUsageQuota;
}

/**
 * Atomically claim one request slot. The conditional UPDATE means two
 * concurrent callers at the limit cannot both pass a read-then-write check.
 */
export async function reserveAiQuota(
  userId: string,
  period: string = currentQuotaPeriod(),
): Promise<AiQuotaReservation> {
  await getOrCreateQuota(userId, period);

  const [reserved] = await db
    .update(aiUsageQuotas)
    .set({
      usedRequests: sql`${aiUsageQuotas.usedRequests} + 1`,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(aiUsageQuotas.userId, userId),
        eq(aiUsageQuotas.period, period),
        sql`${aiUsageQuotas.usedRequests} < ${aiUsageQuotas.maxRequests}`,
        sql`${aiUsageQuotas.usedTokens} < ${aiUsageQuotas.maxTokens}`,
      ),
    )
    .returning();

  if (reserved) return { reserved: true, quota: reserved };

  const quota = await getOrCreateQuota(userId, period);
  return {
    reserved: false,
    reason:
      quota.usedRequests >= quota.maxRequests
        ? "AI request quota exceeded."
        : "AI token quota exceeded.",
    quota,
  };
}

/**
 * Record the tokens a reserved request actually consumed. The request count
 * was already claimed by reserveAiQuota, so only tokens are added here.
 */
export async function settleAiUsage(
  userId: string,
  tokens: number,
  period: string = currentQuotaPeriod(),
): Promise<void> {
  try {
    await db
      .update(aiUsageQuotas)
      .set({
        usedTokens: sql`${aiUsageQuotas.usedTokens} + ${Math.max(0, Math.floor(tokens))}`,
        updatedAt: new Date(),
      })
      .where(
        and(eq(aiUsageQuotas.userId, userId), eq(aiUsageQuotas.period, period)),
      );
  } catch (error) {
    captureException(error, "ai-quota.settleAiUsage");
  }
}

/**
 * Return a reserved slot when the provider call never produced live output.
 */
export async function releaseAiQuota(
  userId: string,
  period: string = currentQuotaPeriod(),
): Promise<void> {
  try {
    await db
      .update(aiUsageQuotas)
      .set({
        usedRequests: sql`GREATEST(${aiUsageQuotas.usedRequests} - 1, 0)`,
        updatedAt: new Date(),
      })
      .where(
        and(eq(aiUsageQuotas.userId, userId), eq(aiUsageQuotas.period, period)),
      );
  } catch (error) {
    captureException(error, "ai-quota.releaseAiQuota");
  }
}

/**
 * Throwing variant for callers that want a hard stop. Prefer checkAiQuota in
 * the LLM gateway so a quota stop is logged as degraded rather than thrown.
 */
export async function assertAiQuotaAvailable(userId: string): Promise<void> {
  const result = await checkAiQuota(userId);
  if (!result.allowed) {
    throw new Error(result.reason ?? "AI quota exceeded.");
  }
}

/**
 * Record consumption against the daily quota. Best-effort: a metering failure
 * must never block the live AI path, so errors are captured and swallowed.
 */
export async function recordAiUsage(
  userId: string,
  tokens: number,
  period: string = currentQuotaPeriod(),
): Promise<void> {
  try {
    await getOrCreateQuota(userId, period);
    await db
      .update(aiUsageQuotas)
      .set({
        usedRequests: sql`${aiUsageQuotas.usedRequests} + 1`,
        usedTokens: sql`${aiUsageQuotas.usedTokens} + ${Math.max(0, Math.floor(tokens))}`,
        updatedAt: new Date(),
      })
      .where(
        and(eq(aiUsageQuotas.userId, userId), eq(aiUsageQuotas.period, period)),
      );
  } catch (error) {
    captureException(error, "ai-quota.recordAiUsage");
  }
}
