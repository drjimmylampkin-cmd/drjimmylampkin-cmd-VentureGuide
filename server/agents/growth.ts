/**
 * Autonomous Growth Engine
 *
 * Evaluates each user's behaviour and produces actionable growth signals:
 *
 *   UPSELL     — User is active on the free tier and hitting feature limits.
 *                Recommend upgrading to Pro.
 *   RETENTION  — User registered but has gone quiet (no activity in N days).
 *                Trigger a re-engagement prompt.
 *   EXPANSION  — Pro user with consistently high usage.
 *                Flag for enterprise/partnership outreach.
 *   NONE       — No action needed at this time.
 *
 * The engine is run as a scheduled background job (default: daily at 02:00 UTC).
 * It can also be triggered manually via POST /api/agents/growth/run (admin only).
 */
import { db } from "../db";
import {
  users,
  activationEvents,
  growthSignals,
  conversations,
  savedDocuments,
} from "@shared/schema";
import { eq, gte, count, and, isNull } from "drizzle-orm";
import { structuredLog } from "../index";

export type GrowthSignalType = "UPSELL" | "RETENTION" | "EXPANSION" | "NONE";

// Thresholds
const FREE_CONVO_UPSELL_THRESHOLD = 5;       // Trigger upsell after 5 conversations on free tier
const FREE_DOC_UPSELL_THRESHOLD = 2;         // Trigger upsell after 2 documents on free tier
const RETENTION_INACTIVITY_DAYS = 7;         // Flag for retention after 7 days with no events
const EXPANSION_CONVO_THRESHOLD = 50;        // Flag pro user for expansion after 50 conversations

export interface GrowthEvalResult {
  userId: string;
  signal: GrowthSignalType;
  reason: string;
}

/**
 * Determine the appropriate growth signal for a single user.
 */
export async function evaluateUserGrowthSignal(userId: string): Promise<GrowthEvalResult> {
  const [user] = await db
    .select({ id: users.id, role: users.role, subscriptionStatus: users.subscriptionStatus, createdAt: users.createdAt })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!user) return { userId, signal: "NONE", reason: "User not found" };

  const isFree = user.role === "user";
  const isPro = ["pro", "admin", "developer"].includes(user.role);

  // Count conversations and documents
  const [{ value: convoCount }] = await db
    .select({ value: count() })
    .from(conversations)
    .where(eq(conversations.userId, userId));

  const [{ value: docCount }] = await db
    .select({ value: count() })
    .from(savedDocuments)
    .where(eq(savedDocuments.userId, userId));

  // Check recent activity (last 7 days)
  const sevenDaysAgo = new Date(Date.now() - RETENTION_INACTIVITY_DAYS * 24 * 60 * 60 * 1000);
  const [{ value: recentEventCount }] = await db
    .select({ value: count() })
    .from(activationEvents)
    .where(and(eq(activationEvents.userId, userId), gte(activationEvents.createdAt, sevenDaysAgo)));

  const accountAgeMs = Date.now() - user.createdAt.getTime();
  const accountAgeDays = accountAgeMs / (24 * 60 * 60 * 1000);

  // Retention: user registered >7 days ago and has had zero recent activity
  if (recentEventCount === 0 && accountAgeDays > RETENTION_INACTIVITY_DAYS) {
    return {
      userId,
      signal: "RETENTION",
      reason: `No activity in the past ${RETENTION_INACTIVITY_DAYS} days (account ${Math.round(accountAgeDays)}d old)`,
    };
  }

  // Upsell: free user hitting usage limits
  if (isFree) {
    if (Number(convoCount) >= FREE_CONVO_UPSELL_THRESHOLD) {
      return {
        userId,
        signal: "UPSELL",
        reason: `Free user with ${convoCount} conversations (threshold: ${FREE_CONVO_UPSELL_THRESHOLD})`,
      };
    }
    if (Number(docCount) >= FREE_DOC_UPSELL_THRESHOLD) {
      return {
        userId,
        signal: "UPSELL",
        reason: `Free user with ${docCount} documents generated (threshold: ${FREE_DOC_UPSELL_THRESHOLD})`,
      };
    }
  }

  // Expansion: pro user with very high usage
  if (isPro && Number(convoCount) >= EXPANSION_CONVO_THRESHOLD) {
    return {
      userId,
      signal: "EXPANSION",
      reason: `Pro user with ${convoCount} conversations — enterprise opportunity`,
    };
  }

  return { userId, signal: "NONE", reason: "Within normal usage bounds" };
}

/**
 * Run the growth engine over all active users and persist new signals.
 * Called by the daily scheduler or the manual admin trigger.
 */
export async function runGrowthEngine(): Promise<{ evaluated: number; signals: GrowthEvalResult[] }> {
  const allUsers = await db.select({ id: users.id }).from(users);
  const results: GrowthEvalResult[] = [];

  for (const user of allUsers) {
    try {
      const result = await evaluateUserGrowthSignal(user.id);

      if (result.signal !== "NONE") {
        // Only insert if there is no unactioned signal of the same type already
        const [existing] = await db
          .select({ id: growthSignals.id })
          .from(growthSignals)
          .where(and(
            eq(growthSignals.userId, user.id),
            eq(growthSignals.signal, result.signal),
            eq(growthSignals.actioned, false)
          ))
          .limit(1);

        if (!existing) {
          await db.insert(growthSignals).values({
            userId: result.userId,
            signal: result.signal,
            reason: result.reason,
          });
          results.push(result);
        }
      }
    } catch (err) {
      structuredLog({ level: "warn", source: "growth-engine", message: "Error evaluating user", userId: user.id, error: String(err) });
    }
  }

  structuredLog({
    level: "info",
    source: "growth-engine",
    message: `Growth engine run complete`,
    evaluated: allUsers.length,
    newSignals: results.length,
    upsell: results.filter(r => r.signal === "UPSELL").length,
    retention: results.filter(r => r.signal === "RETENTION").length,
    expansion: results.filter(r => r.signal === "EXPANSION").length,
  });

  return { evaluated: allUsers.length, signals: results };
}

/**
 * Schedule the growth engine to run daily at ~02:00 UTC.
 * Call once on server startup.
 */
export function scheduleGrowthEngine(): NodeJS.Timeout {
  const msUntilMidnight = (() => {
    const now = new Date();
    const next = new Date(now);
    next.setUTCHours(2, 0, 0, 0);
    if (next <= now) next.setUTCDate(next.getUTCDate() + 1);
    return next.getTime() - now.getTime();
  })();

  const timer = setTimeout(() => {
    runGrowthEngine().catch(err =>
      structuredLog({ level: "error", source: "growth-engine", message: "Scheduled run failed", error: String(err) })
    );
    // Re-schedule daily
    const daily = setInterval(() => {
      runGrowthEngine().catch(err =>
        structuredLog({ level: "error", source: "growth-engine", message: "Scheduled run failed", error: String(err) })
      );
    }, 24 * 60 * 60 * 1000);
    daily.unref();
  }, msUntilMidnight);

  timer.unref();
  return timer;
}
