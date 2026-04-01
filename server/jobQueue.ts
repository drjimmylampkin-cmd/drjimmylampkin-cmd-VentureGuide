import { randomUUID } from "crypto";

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

const jobs = new Map<string, JobRecord>();

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function getJob(jobId: string): JobRecord | undefined {
  return jobs.get(jobId);
}

export function listJobs(limit = 50): JobRecord[] {
  return Array.from(jobs.values())
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, Math.max(1, limit));
}

export function enqueueJob<TPayload, TResult>(
  type: JobType,
  payload: TPayload,
  handler: (payload: TPayload) => Promise<TResult>,
  maxAttempts = 3,
): JobRecord<TPayload, TResult> {
  const now = new Date().toISOString();
  const job: JobRecord<TPayload, TResult> = {
    id: randomUUID(),
    type,
    status: "queued",
    payload,
    attempts: 0,
    maxAttempts,
    createdAt: now,
    updatedAt: now,
  };

  jobs.set(job.id, job);

  void (async () => {
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      job.attempts = attempt;
      job.status = "running";
      job.updatedAt = new Date().toISOString();

      try {
        const result = await handler(payload);
        job.result = result;
        job.status = "completed";
        job.updatedAt = new Date().toISOString();
        return;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        job.error = message;
        job.status = "failed";
        job.updatedAt = new Date().toISOString();

        if (attempt < maxAttempts) {
          await sleep(attempt * 500);
          job.status = "queued";
          job.updatedAt = new Date().toISOString();
        }
      }
    }
  })();

  return job;
}
