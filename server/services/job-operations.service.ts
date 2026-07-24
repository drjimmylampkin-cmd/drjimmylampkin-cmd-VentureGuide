import { and, asc, eq, lt, or, sql } from "drizzle-orm";
import { db } from "../db";
import { jobs, type Job } from "@shared/schema";

export interface QueueMetrics {
  queued: number;
  running: number;
  completed: number;
  failed: number;
  cancelled: number;
  deadLetter: number;
  total: number;
  oldestQueuedAt: string | null;
  oldestQueuedAgeSeconds: number | null;
}

function countFor(rows: Array<{ status: string; value: number }>, status: string): number {
  return Number(rows.find((row) => row.status === status)?.value ?? 0);
}

export async function getQueueMetrics(now = new Date()): Promise<QueueMetrics> {
  const rows = await db
    .select({
      status: jobs.status,
      value: sql<number>`count(*)::int`,
    })
    .from(jobs)
    .groupBy(jobs.status);

  const [oldest] = await db
    .select({ createdAt: jobs.createdAt })
    .from(jobs)
    .where(eq(jobs.status, "queued"))
    .orderBy(asc(jobs.createdAt))
    .limit(1);

  const [deadLetterRow] = await db
    .select({ value: sql<number>`count(*)::int` })
    .from(jobs)
    .where(and(eq(jobs.status, "failed"), sql`${jobs.attempts} >= ${jobs.maxAttempts}`));

  const total = rows.reduce((sum, row) => sum + Number(row.value), 0);
  const oldestQueuedAt = oldest?.createdAt?.toISOString() ?? null;
  const oldestQueuedAgeSeconds = oldest?.createdAt
    ? Math.max(0, Math.floor((now.getTime() - oldest.createdAt.getTime()) / 1_000))
    : null;

  return {
    queued: countFor(rows, "queued"),
    running: countFor(rows, "running"),
    completed: countFor(rows, "completed"),
    failed: countFor(rows, "failed"),
    cancelled: countFor(rows, "cancelled"),
    deadLetter: Number(deadLetterRow?.value ?? 0),
    total,
    oldestQueuedAt,
    oldestQueuedAgeSeconds,
  };
}

export async function listDeadLetterJobs(limit = 100): Promise<Job[]> {
  return db
    .select()
    .from(jobs)
    .where(and(eq(jobs.status, "failed"), sql`${jobs.attempts} >= ${jobs.maxAttempts}`))
    .orderBy(asc(jobs.updatedAt))
    .limit(Math.max(1, Math.min(limit, 500)));
}

export async function replayJob(jobId: string): Promise<Job | null> {
  const [job] = await db
    .update(jobs)
    .set({
      status: "queued",
      attempts: 0,
      result: null,
      error: null,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(jobs.id, jobId),
        or(eq(jobs.status, "failed"), eq(jobs.status, "cancelled")),
      ),
    )
    .returning();

  return job ?? null;
}

export async function cancelJob(jobId: string): Promise<Job | null> {
  const [job] = await db
    .update(jobs)
    .set({
      status: "cancelled",
      error: "Cancelled by an administrator",
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(jobs.id, jobId),
        or(eq(jobs.status, "queued"), eq(jobs.status, "running")),
      ),
    )
    .returning();

  return job ?? null;
}

export async function recoverStaleRunningJobs(
  staleAfterMs = Number(process.env.WORKER_STALE_AFTER_MS ?? 15 * 60_000),
): Promise<number> {
  const cutoff = new Date(Date.now() - Math.max(30_000, staleAfterMs));
  const recovered = await db
    .update(jobs)
    .set({
      status: "queued",
      error: "Recovered after worker heartbeat expired",
      updatedAt: new Date(),
    })
    .where(and(eq(jobs.status, "running"), lt(jobs.updatedAt, cutoff)))
    .returning({ id: jobs.id });

  return recovered.length;
}
