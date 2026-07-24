import { and, asc, eq, or, sql } from "drizzle-orm";
import { db, pool } from "../db";
import { jobs, type Job } from "@shared/schema";
import {
  recoverExpiredJobLeases,
  requestJobCancellation,
} from "./job-lease.service";

export interface QueueMetrics {
  queued: number;
  scheduled: number;
  running: number;
  completed: number;
  completedWithWarnings: number;
  failed: number;
  cancelled: number;
  deadLetter: number;
  total: number;
  oldestQueuedAt: string | null;
  oldestQueuedAgeSeconds: number | null;
  activeWorkers: number;
  lastConsumerHeartbeatAt: string | null;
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

  const [oldest] = await pool.query<{ created_at: Date }>(
    `
      SELECT created_at
      FROM jobs
      WHERE status = 'queued' AND next_attempt_at <= now()
      ORDER BY created_at ASC
      LIMIT 1
    `,
  ).then((result) => result.rows);

  const [scheduledRow] = await pool.query<{ value: number }>(
    `SELECT count(*)::int AS value FROM jobs WHERE status = 'queued' AND next_attempt_at > now()`,
  ).then((result) => result.rows);

  const [deadLetterRow] = await pool.query<{ value: number }>(
    `
      SELECT count(*)::int AS value
      FROM jobs
      WHERE status = 'failed' AND attempts >= max_attempts
    `,
  ).then((result) => result.rows);

  const [workerRow] = await pool.query<{
    active_workers: number;
    last_heartbeat_at: Date | null;
  }>(
    `
      SELECT
        count(*) FILTER (WHERE heartbeat_at >= now() - interval '90 seconds')::int AS active_workers,
        max(heartbeat_at) AS last_heartbeat_at
      FROM worker_heartbeats
    `,
  ).then((result) => result.rows);

  const total = rows.reduce((sum, row) => sum + Number(row.value), 0);
  const oldestQueuedAt = oldest?.created_at?.toISOString() ?? null;
  const oldestQueuedAgeSeconds = oldest?.created_at
    ? Math.max(0, Math.floor((now.getTime() - oldest.created_at.getTime()) / 1_000))
    : null;

  return {
    queued: countFor(rows, "queued"),
    scheduled: Number(scheduledRow?.value ?? 0),
    running: countFor(rows, "running"),
    completed: countFor(rows, "completed"),
    completedWithWarnings: countFor(rows, "completed_with_warnings"),
    failed: countFor(rows, "failed"),
    cancelled: countFor(rows, "cancelled"),
    deadLetter: Number(deadLetterRow?.value ?? 0),
    total,
    oldestQueuedAt,
    oldestQueuedAgeSeconds,
    activeWorkers: Number(workerRow?.active_workers ?? 0),
    lastConsumerHeartbeatAt: workerRow?.last_heartbeat_at?.toISOString() ?? null,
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
  await pool.query(
    `
      UPDATE jobs
      SET status = 'queued',
          attempts = 0,
          result = NULL,
          error = NULL,
          next_attempt_at = now(),
          cancel_requested_at = NULL,
          completed_at = NULL,
          dead_lettered_at = NULL,
          locked_by = NULL,
          locked_at = NULL,
          heartbeat_at = NULL,
          lease_expires_at = NULL,
          updated_at = now()
      WHERE id = $1 AND status IN ('failed', 'cancelled', 'completed_with_warnings')
    `,
    [jobId],
  );
  const [job] = await db.select().from(jobs).where(eq(jobs.id, jobId)).limit(1);
  return job ?? null;
}

export async function cancelJob(jobId: string): Promise<Job | null> {
  const status = await requestJobCancellation(jobId);
  if (!status) return null;
  const [job] = await db.select().from(jobs).where(eq(jobs.id, jobId)).limit(1);
  return job ?? null;
}

/** Backward-compatible alias retained for worker scripts and tests. */
export async function recoverStaleRunningJobs(): Promise<number> {
  const recovered = await recoverExpiredJobLeases();
  return recovered.requeued + recovered.deadLettered;
}

export async function listWorkerHeartbeats(maxAgeSeconds = 300): Promise<unknown[]> {
  const result = await pool.query(
    `
      SELECT worker_name, instance_id, release_sha, status, active_jobs,
             processed_total, failed_total, details, heartbeat_at, started_at,
             (heartbeat_at >= now() - ($1::int * interval '1 second')) AS fresh
      FROM worker_heartbeats
      ORDER BY worker_name, heartbeat_at DESC
    `,
    [Math.max(30, maxAgeSeconds)],
  );
  return result.rows;
}

export async function pruneTerminalJobs(retentionDays = 90): Promise<number> {
  const result = await pool.query(
    `
      DELETE FROM jobs
      WHERE status IN ('completed', 'completed_with_warnings', 'cancelled')
        AND COALESCE(completed_at, updated_at) < now() - ($1::int * interval '1 day')
    `,
    [Math.max(7, retentionDays)],
  );
  return result.rowCount ?? 0;
}
