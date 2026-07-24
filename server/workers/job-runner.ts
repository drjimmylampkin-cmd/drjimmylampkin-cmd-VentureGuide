import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { db } from "../db";
import { jobs } from "@shared/schema";
import { captureException, captureMessage } from "../lib/observability";
import { refreshFundingOptionsFromVerifiedCandidates } from "../engines/funding/funding-refresh-engine";
import { refreshResourcesFromVerifiedCandidates } from "../engines/resources/resource-refresh-engine";
import { workflowNameSchema } from "../orchestration/workflow-types";
import { runWorkflowSync } from "../orchestration/workflow-engine";

export type JobRow = typeof jobs.$inferSelect;
export type JobHandler = (job: JobRow) => Promise<Record<string, unknown>>;

const defaultTimeoutMs = Number(process.env.WORKER_JOB_TIMEOUT_MS ?? 5 * 60_000);
const defaultConcurrency = Number(process.env.WORKER_CONCURRENCY ?? 4);

async function runWorkflowJob(job: JobRow): Promise<Record<string, unknown>> {
  const workflow = String(job.type).replace("workflow.", "");
  const parsedWorkflow = workflowNameSchema.parse(workflow);
  const payload = (job.payload ?? {}) as {
    input?: Record<string, unknown>;
    shadowMl?: boolean;
  };

  const result = await runWorkflowSync({
    workflow: parsedWorkflow,
    input: payload.input ?? {},
    shadowMl: payload.shadowMl ?? true,
  });
  return result as unknown as Record<string, unknown>;
}

const handlers: Record<string, JobHandler> = {
  "funding.refresh": async () => {
    const result = await refreshFundingOptionsFromVerifiedCandidates();
    return result as unknown as Record<string, unknown>;
  },
  "resources.refresh": async () => {
    const result = await refreshResourcesFromVerifiedCandidates();
    return result as unknown as Record<string, unknown>;
  },
  "content.refresh": async () => {
    const funding = await refreshFundingOptionsFromVerifiedCandidates();
    const resources = await refreshResourcesFromVerifiedCandidates();
    return { funding, resources } as unknown as Record<string, unknown>;
  },
  "compliance.reminders": async () => ({
    checked: true,
    at: new Date().toISOString(),
  }),
  "workflow.business_launch": runWorkflowJob,
  "workflow.funding_readiness": runWorkflowJob,
  "workflow.compliance_review": runWorkflowJob,
  "workflow.document_package": runWorkflowJob,
  "workflow.ml_scoring": runWorkflowJob,
};

/** Register or replace a durable job handler. */
export function registerJobHandler(type: string, handler: JobHandler): void {
  handlers[type] = handler;
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) return promise;

  return new Promise<T>((resolve, reject) => {
    const timeout = setTimeout(() => {
      reject(new Error(`${label} exceeded timeout of ${timeoutMs}ms`));
    }, timeoutMs);
    timeout.unref();

    promise.then(
      (value) => {
        clearTimeout(timeout);
        resolve(value);
      },
      (error) => {
        clearTimeout(timeout);
        reject(error);
      },
    );
  });
}

async function claimJobs(limit: number, allowedTypes?: string[]): Promise<JobRow[]> {
  const whereClause =
    allowedTypes && allowedTypes.length > 0
      ? and(eq(jobs.status, "queued"), inArray(jobs.type, allowedTypes))
      : eq(jobs.status, "queued");

  const queued = await db
    .select()
    .from(jobs)
    .where(whereClause)
    .orderBy(asc(jobs.createdAt))
    .limit(Math.max(1, limit));

  const claimed: JobRow[] = [];
  for (const job of queued) {
    const [row] = await db
      .update(jobs)
      .set({
        status: "running",
        attempts: sql`${jobs.attempts} + 1`,
        error: null,
        updatedAt: new Date(),
      })
      .where(and(eq(jobs.id, job.id), eq(jobs.status, "queued")))
      .returning();
    if (row) claimed.push(row);
  }

  return claimed;
}

async function processClaimedJob(job: JobRow, timeoutMs: number): Promise<void> {
  const handler = handlers[job.type];
  if (!handler) {
    await db
      .update(jobs)
      .set({
        status: "failed",
        error: `No handler registered for job type: ${job.type}`,
        updatedAt: new Date(),
      })
      .where(and(eq(jobs.id, job.id), eq(jobs.status, "running")));
    captureMessage(
      "warn",
      "worker.no_handler",
      `No handler registered for job type: ${job.type}`,
    );
    return;
  }

  try {
    const result = await withTimeout(
      handler(job),
      timeoutMs,
      `Job ${job.id} (${job.type})`,
    );

    await db
      .update(jobs)
      .set({
        status: "completed",
        result,
        error: null,
        updatedAt: new Date(),
      })
      .where(and(eq(jobs.id, job.id), eq(jobs.status, "running")));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const nextStatus = job.attempts >= job.maxAttempts ? "failed" : "queued";
    await db
      .update(jobs)
      .set({
        status: nextStatus,
        error: message,
        updatedAt: new Date(),
      })
      .where(and(eq(jobs.id, job.id), eq(jobs.status, "running")));
    captureException(error, "worker.job_failed", {
      jobId: job.id,
      jobType: job.type,
      attempts: job.attempts,
      maxAttempts: job.maxAttempts,
      nextStatus,
    });
  }
}

/**
 * Claim and execute one durable-job batch. Claims are conditional, so multiple
 * replicas can poll safely without processing the same queued row twice.
 */
export async function runDueJobsOnce(
  limit = 10,
  options: {
    concurrency?: number;
    timeoutMs?: number;
    allowedTypes?: string[];
  } = {},
): Promise<number> {
  const claimed = await claimJobs(limit, options.allowedTypes);
  if (claimed.length === 0) return 0;

  const concurrency = Math.max(
    1,
    Math.min(options.concurrency ?? defaultConcurrency, claimed.length),
  );
  const timeoutMs = options.timeoutMs ?? defaultTimeoutMs;

  for (let offset = 0; offset < claimed.length; offset += concurrency) {
    await Promise.all(
      claimed
        .slice(offset, offset + concurrency)
        .map((job) => processClaimedJob(job, timeoutMs)),
    );
  }

  return claimed.length;
}
