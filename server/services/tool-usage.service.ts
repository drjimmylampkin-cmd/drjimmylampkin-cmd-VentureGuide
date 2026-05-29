import type { Request } from "express";
import { and, eq, sql } from "drizzle-orm";
import { db } from "../db";
import { toolUsage } from "@shared/schema";

export interface ToolUsageIdentity {
  userId: string | null;
  anonymousKey: string | null;
}

export interface MonthlyToolUsage {
  period: string;
  usage: typeof toolUsage.$inferSelect | undefined;
  count: number;
}

export function getToolUsageIdentity(
  req: Request,
  userId: string | null,
): ToolUsageIdentity {
  return {
    userId,
    anonymousKey: userId ? null : req.ip ?? "unknown",
  };
}

export function currentUsagePeriod(now = new Date()): string {
  return now.toISOString().slice(0, 7);
}

export async function getMonthlyToolUsage(input: {
  tool: string;
  userId: string | null;
  anonymousKey: string | null;
}): Promise<MonthlyToolUsage> {
  const period = currentUsagePeriod();
  const whereClause = input.userId
    ? and(
        eq(toolUsage.userId, input.userId),
        eq(toolUsage.tool, input.tool),
        eq(toolUsage.period, period),
      )
    : and(
        eq(toolUsage.anonymousKey, input.anonymousKey ?? "unknown"),
        eq(toolUsage.tool, input.tool),
        eq(toolUsage.period, period),
      );

  const [usage] = await db
    .select()
    .from(toolUsage)
    .where(whereClause)
    .limit(1);

  return {
    period,
    usage,
    count: usage?.count ?? 0,
  };
}

export async function incrementMonthlyToolUsage(input: {
  tool: string;
  userId: string | null;
  anonymousKey: string | null;
}): Promise<{ period: string; count: number }> {
  const current = await getMonthlyToolUsage(input);

  if (current.usage) {
    await db
      .update(toolUsage)
      .set({
        count: sql`${toolUsage.count} + 1`,
        updatedAt: new Date(),
      })
      .where(eq(toolUsage.id, current.usage.id));
  } else {
    await db.insert(toolUsage).values({
      userId: input.userId,
      anonymousKey: input.userId ? null : input.anonymousKey,
      tool: input.tool,
      period: current.period,
      count: 1,
    });
  }

  return {
    period: current.period,
    count: current.count + 1,
  };
}
