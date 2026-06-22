import { randomUUID } from "crypto";
import { db } from "./db";
import { jobs } from "@shared/schema";
import { eq, desc } from "drizzle-orm";
import { captureException } from "./lib/observability";
import { publish } from "./lib/redis";

export type JobStatus = "queued" | "running" | "completed" | "failed";
export type JobType =
  | "content_generation"
  | "video_processing"
  | "analytics_processing"
  | "document_generation";

export interface JobRecord<TPayload = unknown, TResult = unknown> {
  id: string;
  type: JobType;
  status: JobStatus;
  payload: TPayload;
  result?: TResult;
  error?: string;
  attempts: number;
  maxAttempts: number;
  createdAt: string;
  updatedAt: string;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function rowToRecord(row: typeof jobs.$inferSelect): JobRecord {
  return {
    id: row.id,
    type: row.type as JobType,
    status: row.status as JobStatus,
    payload: row.payload,
    result: row.result as unknown,
    error: row.error ?? undefined,
    attempts: row.attempts,
    maxAttempts: row.maxAttempts,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function getJob(jobId: string): Promise<JobRecord | undefined> {
  const [row] = await db.select().from(jobs).where(eq(jobs.id, jobId)).limit(1);
  return row ? rowToRecord(row) : undefined;
}

export async function listJobs(limit = 50): Promise<JobRecord[]> {
  const rows = await db
    .select()
    .from(jobs)
    .orderBy(desc(jobs.createdAt))
    .limit(Math.max(1, limit));
  return rows.map(rowToRecord);
}

/**
 * @deprecated Use `enqueueDurableJob()` from `server/services/durable-job.service.ts`
 * instead. Closure-based jobs cannot be replayed after the server process
 * restarts, because the in-process handler reference is lost. The standalone
 * worker (`server/workers/job-runner.ts`) selects handlers by `job.type`, which
 * survives restarts.
 */
export async function enqueueJob<TPayload extends Record<string, unknown>, TResult>(
  type: JobType,
  payload: TPayload,
  handler: (payload: TPayload) => Promise<TResult>,
  maxAttempts = 3,
): Promise<JobRecord<TPayload, TResult>> {
  const id = randomUUID();
  const now = new Date();

  const [row] = await db
    .insert(jobs)
    .values({
      id,
      type,
      status: "queued",
      payload,
      attempts: 0,
      maxAttempts,
      createdAt: now,
      updatedAt: now,
    })
    .returning();

  void runJob(row.id, payload, handler, maxAttempts);

  return rowToRecord(row) as JobRecord<TPayload, TResult>;
}

async function runJob<TPayload extends Record<string, unknown>, TResult>(
  jobId: string,
  payload: TPayload,
  handler: (payload: TPayload) => Promise<TResult>,
  maxAttempts: number,
): Promise<void> {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    await db
      .update(jobs)
      .set({ status: "running", attempts: attempt, updatedAt: new Date() })
      .where(eq(jobs.id, jobId));

    try {
      const result = await handler(payload);
      await db
        .update(jobs)
        .set({
          status: "completed",
          result: result as Record<string, unknown>,
          updatedAt: new Date(),
        })
        .where(eq(jobs.id, jobId));
      void publish("jobs:completed", JSON.stringify({ jobId, status: "completed" }));
      return;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const isFinal = attempt >= maxAttempts;

      await db
        .update(jobs)
        .set({
          status: isFinal ? "failed" : "queued",
          error: message,
          updatedAt: new Date(),
        })
        .where(eq(jobs.id, jobId));

      if (!isFinal) {
        await sleep(attempt * 500);
      } else {
        captureException(error, "jobQueue.failed", { jobId, attempt });
        void publish("jobs:failed", JSON.stringify({ jobId, status: "failed", error: message }));
      }
    }
  }
}

export async function resumePendingJobs(): Promise<void> {
  // Jobs stuck in "running" at startup were interrupted by a crash. Their handler
  // closures are no longer available (they were registered in-process by the caller
  // of enqueueJob), so there is no way to replay them after restart. Mark them
  // failed so callers can inspect the job status and re-submit if needed.
  await db
    .update(jobs)
    .set({
      status: "failed",
      error: "Job interrupted by server restart — please re-submit.",
      updatedAt: new Date(),
    })
    .where(eq(jobs.status, "running"));
}
