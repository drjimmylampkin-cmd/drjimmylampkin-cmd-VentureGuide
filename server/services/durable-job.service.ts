import { randomUUID } from "crypto";
import { db } from "../db";
import { jobs } from "@shared/schema";
import type { Job } from "@shared/schema";

export interface DurableJobInput {
  type: string;
  payload: Record<string, unknown>;
  maxAttempts?: number;
}

/**
 * Insert a queued job row that the standalone worker will claim and run.
 *
 * Unlike the legacy closure-based `enqueueJob` in `server/jobQueue.ts`,
 * this enqueue path does not depend on an in-process handler. The
 * worker-side handler is selected by `job.type` in
 * `server/workers/job-runner.ts`, so a restart cannot orphan the job.
 */
export async function enqueueDurableJob(
  input: DurableJobInput,
): Promise<Job> {
  const now = new Date();

  const [row] = await db
    .insert(jobs)
    .values({
      id: randomUUID(),
      type: input.type,
      status: "queued",
      payload: input.payload,
      attempts: 0,
      maxAttempts: input.maxAttempts ?? 3,
      createdAt: now,
      updatedAt: now,
    })
    .returning();

  return row;
}
