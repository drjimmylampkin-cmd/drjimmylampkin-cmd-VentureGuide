import { captureException, captureMessage } from "../lib/observability";
import { refreshFundingOptionsFromVerifiedCandidates } from "../engines/funding/funding-refresh-engine";
import { refreshResourcesFromVerifiedCandidates } from "../engines/resources/resource-refresh-engine";
import { workflowNameSchema } from "../orchestration/workflow-types";
import { runWorkflowSync } from "../orchestration/workflow-engine";
import {
  cancelLeasedJob,
  claimDueJobs,
  completeLeasedJob,
  failLeasedJob,
  isJobCancellationRequested,
  recoverExpiredJobLeases,
  releaseWorkerLeases,
  renewJobLease,
  type LeasedJob,
} from "../services/job-lease.service";

export type JobRow = LeasedJob;

export interface JobExecutionContext {
  signal: AbortSignal;
  jobId: string;
  workflowRunId: string;
  idempotencyKey: string;
}

export type JobHandler = (
  job: JobRow,
  context: JobExecutionContext,
) => Promise<Record<string, unknown>>;

const defaultTimeoutMs = Number(process.env.WORKER_JOB_TIMEOUT_MS ?? 5 * 60_000);
const defaultConcurrency = Number(process.env.WORKER_CONCURRENCY ?? 4);
const defaultLeaseMs = Number(process.env.WORKER_LEASE_MS ?? 90_000);

async function runWorkflowJob(
  job: JobRow,
  context: JobExecutionContext,
): Promise<Record<string, unknown>> {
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
    signal: context.signal,
    jobId: job.id,
    workflowRunId: context.workflowRunId,
    idempotencyKey: context.idempotencyKey,
  });

  if (!result.ok) {
    const failedTasks = result.results
      .filter((task) => !task.ok && task.task !== "ml.predict")
      .map((task) => `${task.task}: ${task.error ?? "failed"}`);
    throw new Error(
      failedTasks.length
        ? `Workflow ${parsedWorkflow} failed: ${failedTasks.join("; ")}`
        : `Workflow ${parsedWorkflow} failed`,
    );
  }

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
  "compliance.reminders": async (_job, context) => ({
    checked: true,
    at: new Date().toISOString(),
    idempotencyKey: context.idempotencyKey,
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

function cancellationError(reason: unknown): Error {
  const error = new Error(
    typeof reason === "string" ? reason : "Job execution was cancelled",
  );
  error.name = "AbortError";
  return error;
}

async function processClaimedJob(input: {
  job: JobRow;
  timeoutMs: number;
  leaseMs: number;
  workerInstanceId: string;
}): Promise<void> {
  const { job, timeoutMs, leaseMs, workerInstanceId } = input;
  const handler = handlers[job.type];
  if (!handler) {
    await failLeasedJob({
      job,
      workerInstanceId,
      error: `No handler registered for job type: ${job.type}`,
      forceDeadLetter: true,
    });
    captureMessage(
      "warn",
      "worker.no_handler",
      `No handler registered for job type: ${job.type}`,
    );
    return;
  }

  const controller = new AbortController();
  const workflowRunId = job.workflowRunId ?? job.id;
  const idempotencyKey = job.idempotencyKey ?? `job:${job.id}`;
  const heartbeatMs = Math.max(1_000, Math.floor(leaseMs / 3));
  let heartbeatInFlight = false;

  const heartbeat = setInterval(async () => {
    if (heartbeatInFlight || controller.signal.aborted) return;
    heartbeatInFlight = true;
    try {
      const cancellationRequested = await isJobCancellationRequested({
        jobId: job.id,
        workerInstanceId,
      });
      if (cancellationRequested) {
        controller.abort("Cancellation requested");
        return;
      }
      const renewed = await renewJobLease({
        jobId: job.id,
        workerInstanceId,
        leaseMs,
      });
      if (!renewed) {
        controller.abort("Job lease was lost");
      }
    } catch (error) {
      captureException(error, "worker.heartbeat_failed", {
        jobId: job.id,
        workerInstanceId,
      });
      controller.abort("Job heartbeat failed");
    } finally {
      heartbeatInFlight = false;
    }
  }, heartbeatMs);
  heartbeat.unref();

  const timeout = setTimeout(() => {
    controller.abort(`Job exceeded timeout of ${timeoutMs}ms`);
  }, Math.max(1_000, timeoutMs));
  timeout.unref();

  try {
    const handlerPromise = handler(job, {
      signal: controller.signal,
      jobId: job.id,
      workflowRunId,
      idempotencyKey,
    });

    const abortPromise = new Promise<never>((_resolve, reject) => {
      controller.signal.addEventListener(
        "abort",
        () => reject(cancellationError(controller.signal.reason)),
        { once: true },
      );
    });

    const result = await Promise.race([handlerPromise, abortPromise]);
    if (controller.signal.aborted) {
      throw cancellationError(controller.signal.reason);
    }

    const warnings = Array.isArray(result.warnings)
      ? result.warnings.filter((warning): warning is string => typeof warning === "string")
      : [];
    const completed = await completeLeasedJob({
      jobId: job.id,
      workerInstanceId,
      result,
      warnings,
    });
    if (!completed) {
      throw new Error(`Could not complete job ${job.id}; lease was no longer owned`);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const cancellationRequested = await isJobCancellationRequested({
      jobId: job.id,
      workerInstanceId,
    }).catch(() => false);

    if (cancellationRequested || controller.signal.reason === "Cancellation requested") {
      await cancelLeasedJob({
        jobId: job.id,
        workerInstanceId,
        reason: message,
      });
      captureMessage("info", "worker.job_cancelled", `Job ${job.id} cancelled`, {
        jobId: job.id,
        jobType: job.type,
      });
      return;
    }

    const nextStatus = await failLeasedJob({
      job,
      workerInstanceId,
      error: message,
    });
    captureException(error, "worker.job_failed", {
      jobId: job.id,
      jobType: job.type,
      attempts: job.attempts,
      maxAttempts: job.maxAttempts,
      nextStatus,
    });
  } finally {
    clearInterval(heartbeat);
    clearTimeout(timeout);
  }
}

/**
 * Claim and execute one durable-job batch using PostgreSQL SKIP LOCKED leases.
 * Multiple replicas can safely poll without processing the same queued row.
 */
export async function runDueJobsOnce(
  limit = 10,
  options: {
    concurrency?: number;
    timeoutMs?: number;
    leaseMs?: number;
    allowedTypes?: string[];
    workerInstanceId?: string;
  } = {},
): Promise<number> {
  const workerInstanceId =
    options.workerInstanceId ??
    process.env.WORKER_INSTANCE_ID ??
    process.env.HOSTNAME ??
    `worker-${process.pid}`;
  const leaseMs = Math.max(
    10_000,
    options.leaseMs ?? defaultLeaseMs,
    Math.min(options.timeoutMs ?? defaultTimeoutMs, 30_000),
  );

  const claimed = await claimDueJobs({
    limit,
    workerInstanceId,
    leaseMs,
    allowedTypes: options.allowedTypes,
  });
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
        .map((job) =>
          processClaimedJob({ job, timeoutMs, leaseMs, workerInstanceId }),
        ),
    );
  }

  return claimed.length;
}

export { recoverExpiredJobLeases, releaseWorkerLeases };
