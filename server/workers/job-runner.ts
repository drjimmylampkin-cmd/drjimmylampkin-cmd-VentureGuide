import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "../db";
import { jobs } from "@shared/schema";
import { captureException, captureMessage } from "../lib/observability";
import { refreshFundingOptionsFromVerifiedCandidates } from "../engines/funding/funding-refresh-engine";
import { refreshResourcesFromVerifiedCandidates } from "../engines/resources/resource-refresh-engine";
import { workflowNameSchema } from "../orchestration/workflow-types";
import { runWorkflowSync } from "../orchestration/workflow-engine";

type JobRow = typeof jobs.$inferSelect;

export type JobHandler = (job: JobRow) => Promise<Record<string, unknown>>;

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

/**
 * Register or replace a handler for a job type. Exposed so feature
 * modules can plug in their own work without editing this file.
 */
export function registerJobHandler(type: string, handler: JobHandler): void {
  handlers[type] = handler;
}

/**
 * Pull one batch of queued jobs and execute them. Safe to invoke from
 * either the web server (legacy path) or a dedicated worker process.
 */
export async function runDueJobsOnce(limit = 10): Promise<number> {
  const queued = await db
    .select()
    .from(jobs)
    .where(eq(jobs.status, "queued"))
    .orderBy(asc(jobs.createdAt))
    .limit(Math.max(1, limit));

  if (queued.length === 0) return 0;

  for (const job of queued) {
    // Best-effort optimistic claim: only flip queued→running if still queued.
    const claimed = await db
      .update(jobs)
      .set({
        status: "running",
        attempts: sql`${jobs.attempts} + 1`,
        updatedAt: new Date(),
      })
      .where(and(eq(jobs.id, job.id), eq(jobs.status, "queued")))
      .returning({ id: jobs.id });

    if (claimed.length === 0) {
      continue;
    }

    const handler = handlers[job.type];
    if (!handler) {
      await db
        .update(jobs)
        .set({
          status: "failed",
          error: `No handler registered for job type: ${job.type}`,
          updatedAt: new Date(),
        })
        .where(eq(jobs.id, job.id));
      captureMessage(
        "warn",
        "worker.no_handler",
        `No handler registered for job type: ${job.type}`,
      );
      continue;
    }

    try {
      const result = await handler(job);
      await db
        .update(jobs)
        .set({
          status: "completed",
          result,
          error: null,
          updatedAt: new Date(),
        })
        .where(eq(jobs.id, job.id));
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const nextStatus =
        job.attempts + 1 >= job.maxAttempts ? "failed" : "queued";
      await db
        .update(jobs)
        .set({
          status: nextStatus,
          error: message,
          updatedAt: new Date(),
        })
        .where(eq(jobs.id, job.id));
      captureException(error, "worker.job_failed", {
        jobId: job.id,
        jobType: job.type,
        attempts: job.attempts + 1,
        nextStatus,
      });
    }
  }

  return queued.length;
}
