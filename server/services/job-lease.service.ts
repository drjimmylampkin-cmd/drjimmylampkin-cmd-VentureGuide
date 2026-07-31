import { randomInt } from "node:crypto";
import { pool } from "../db";

export type DurableJobStatus =
  | "queued"
  | "running"
  | "completed"
  | "completed_with_warnings"
  | "failed"
  | "cancelled";

export interface LeasedJob {
  id: string;
  type: string;
  status: DurableJobStatus;
  payload: Record<string, unknown>;
  result: Record<string, unknown> | null;
  error: string | null;
  attempts: number;
  maxAttempts: number;
  createdAt: Date;
  updatedAt: Date;
  lockedBy: string | null;
  lockedAt: Date | null;
  heartbeatAt: Date | null;
  leaseExpiresAt: Date | null;
  nextAttemptAt: Date;
  cancelRequestedAt: Date | null;
  completedAt: Date | null;
  deadLetteredAt: Date | null;
  idempotencyKey: string | null;
  workflowRunId: string | null;
}

interface JobRow {
  id: string;
  type: string;
  status: DurableJobStatus;
  payload: Record<string, unknown>;
  result: Record<string, unknown> | null;
  error: string | null;
  attempts: number;
  max_attempts: number;
  created_at: Date;
  updated_at: Date;
  locked_by: string | null;
  locked_at: Date | null;
  heartbeat_at: Date | null;
  lease_expires_at: Date | null;
  next_attempt_at: Date;
  cancel_requested_at: Date | null;
  completed_at: Date | null;
  dead_lettered_at: Date | null;
  idempotency_key: string | null;
  workflow_run_id: string | null;
}

function mapRow(row: JobRow): LeasedJob {
  return {
    id: row.id,
    type: row.type,
    status: row.status,
    payload: row.payload ?? {},
    result: row.result,
    error: row.error,
    attempts: Number(row.attempts),
    maxAttempts: Number(row.max_attempts),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    lockedBy: row.locked_by,
    lockedAt: row.locked_at,
    heartbeatAt: row.heartbeat_at,
    leaseExpiresAt: row.lease_expires_at,
    nextAttemptAt: row.next_attempt_at,
    cancelRequestedAt: row.cancel_requested_at,
    completedAt: row.completed_at,
    deadLetteredAt: row.dead_lettered_at,
    idempotencyKey: row.idempotency_key,
    workflowRunId: row.workflow_run_id,
  };
}

const RETURNING_COLUMNS = `
  id, type, status, payload, result, error, attempts, max_attempts,
  created_at, updated_at, locked_by, locked_at, heartbeat_at,
  lease_expires_at, next_attempt_at, cancel_requested_at, completed_at,
  dead_lettered_at, idempotency_key, workflow_run_id
`;

/**
 * The claim statement joins the candidate CTE, which also exposes `id`, so its
 * RETURNING list has to name the target table explicitly or PostgreSQL rejects
 * the whole claim as ambiguous and no job ever runs.
 */
const CLAIM_RETURNING_COLUMNS = RETURNING_COLUMNS.split(",")
  .map((column) => `j.${column.trim()}`)
  .join(", ");

export async function claimDueJobs(input: {
  limit: number;
  workerInstanceId: string;
  leaseMs: number;
  allowedTypes?: string[];
}): Promise<LeasedJob[]> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query<JobRow>(
      `
        WITH candidates AS (
          SELECT id
          FROM jobs
          WHERE status = 'queued'
            AND next_attempt_at <= now()
            AND cancel_requested_at IS NULL
            AND ($4::text[] IS NULL OR type = ANY($4::text[]))
          ORDER BY next_attempt_at ASC, created_at ASC
          FOR UPDATE SKIP LOCKED
          LIMIT $1
        )
        UPDATE jobs AS j
        SET status = 'running',
            locked_by = $2,
            locked_at = now(),
            heartbeat_at = now(),
            lease_expires_at = now() + ($3::bigint * interval '1 millisecond'),
            attempts = j.attempts + 1,
            error = NULL,
            updated_at = now()
        FROM candidates
        WHERE j.id = candidates.id
        RETURNING ${CLAIM_RETURNING_COLUMNS}
      `,
      [
        Math.max(1, input.limit),
        input.workerInstanceId,
        Math.max(5_000, input.leaseMs),
        input.allowedTypes?.length ? input.allowedTypes : null,
      ],
    );
    await client.query("COMMIT");
    return result.rows.map(mapRow);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function renewJobLease(input: {
  jobId: string;
  workerInstanceId: string;
  leaseMs: number;
}): Promise<boolean> {
  const result = await pool.query(
    `
      UPDATE jobs
      SET heartbeat_at = now(),
          lease_expires_at = now() + ($3::bigint * interval '1 millisecond'),
          updated_at = now()
      WHERE id = $1
        AND status = 'running'
        AND locked_by = $2
        AND cancel_requested_at IS NULL
    `,
    [input.jobId, input.workerInstanceId, Math.max(5_000, input.leaseMs)],
  );
  return result.rowCount === 1;
}

export async function isJobCancellationRequested(input: {
  jobId: string;
  workerInstanceId: string;
}): Promise<boolean> {
  const result = await pool.query<{ cancel_requested_at: Date | null; status: string }>(
    `SELECT cancel_requested_at, status FROM jobs WHERE id = $1 AND locked_by = $2 LIMIT 1`,
    [input.jobId, input.workerInstanceId],
  );
  const row = result.rows[0];
  return !row || row.status === "cancelled" || Boolean(row.cancel_requested_at);
}

export async function completeLeasedJob(input: {
  jobId: string;
  workerInstanceId: string;
  result: Record<string, unknown>;
  warnings?: string[];
}): Promise<boolean> {
  const status: DurableJobStatus = input.warnings?.length
    ? "completed_with_warnings"
    : "completed";
  const updated = await pool.query(
    `
      UPDATE jobs
      SET status = $3,
          result = $4::jsonb,
          error = NULL,
          completed_at = now(),
          locked_by = NULL,
          locked_at = NULL,
          heartbeat_at = NULL,
          lease_expires_at = NULL,
          updated_at = now()
      WHERE id = $1
        AND status = 'running'
        AND locked_by = $2
        AND cancel_requested_at IS NULL
    `,
    [input.jobId, input.workerInstanceId, status, JSON.stringify(input.result)],
  );
  return updated.rowCount === 1;
}

function computeBackoffMs(attempt: number): number {
  const base = Number(process.env.WORKER_RETRY_BASE_MS ?? 2_000);
  const max = Number(process.env.WORKER_RETRY_MAX_MS ?? 15 * 60_000);
  const exponential = Math.min(max, Math.max(250, base) * 2 ** Math.max(0, attempt - 1));
  const jitter = randomInt(0, Math.max(1, Math.floor(exponential * 0.2)));
  return Math.min(max, exponential + jitter);
}

export async function failLeasedJob(input: {
  job: LeasedJob;
  workerInstanceId: string;
  error: string;
  forceDeadLetter?: boolean;
}): Promise<DurableJobStatus> {
  const exhausted = input.forceDeadLetter || input.job.attempts >= input.job.maxAttempts;
  const nextStatus: DurableJobStatus = exhausted ? "failed" : "queued";
  const backoffMs = exhausted ? 0 : computeBackoffMs(input.job.attempts);

  await pool.query(
    `
      UPDATE jobs
      SET status = $3,
          error = $4,
          next_attempt_at = CASE
            WHEN $3 = 'queued' THEN now() + ($5::bigint * interval '1 millisecond')
            ELSE next_attempt_at
          END,
          dead_lettered_at = CASE WHEN $3 = 'failed' THEN now() ELSE NULL END,
          locked_by = NULL,
          locked_at = NULL,
          heartbeat_at = NULL,
          lease_expires_at = NULL,
          updated_at = now()
      WHERE id = $1
        AND status = 'running'
        AND locked_by = $2
    `,
    [input.job.id, input.workerInstanceId, nextStatus, input.error.slice(0, 8_000), backoffMs],
  );

  return nextStatus;
}

export async function cancelLeasedJob(input: {
  jobId: string;
  workerInstanceId: string;
  reason?: string;
}): Promise<boolean> {
  const result = await pool.query(
    `
      UPDATE jobs
      SET status = 'cancelled',
          error = $3,
          completed_at = now(),
          locked_by = NULL,
          locked_at = NULL,
          heartbeat_at = NULL,
          lease_expires_at = NULL,
          updated_at = now()
      WHERE id = $1
        AND status = 'running'
        AND locked_by = $2
    `,
    [input.jobId, input.workerInstanceId, input.reason ?? "Cancellation requested"],
  );
  return result.rowCount === 1;
}

export async function recoverExpiredJobLeases(): Promise<{
  requeued: number;
  deadLettered: number;
}> {
  const result = await pool.query<{ status: DurableJobStatus }>(
    `
      UPDATE jobs
      SET status = CASE WHEN attempts >= max_attempts THEN 'failed' ELSE 'queued' END,
          error = CASE
            WHEN attempts >= max_attempts THEN 'Lease expired after maximum attempts'
            ELSE 'Lease expired; recovered for retry'
          END,
          next_attempt_at = CASE
            WHEN attempts >= max_attempts THEN next_attempt_at
            ELSE now()
          END,
          dead_lettered_at = CASE WHEN attempts >= max_attempts THEN now() ELSE NULL END,
          locked_by = NULL,
          locked_at = NULL,
          heartbeat_at = NULL,
          lease_expires_at = NULL,
          updated_at = now()
      WHERE status = 'running'
        AND lease_expires_at IS NOT NULL
        AND lease_expires_at < now()
      RETURNING status
    `,
  );
  return {
    requeued: result.rows.filter((row) => row.status === "queued").length,
    deadLettered: result.rows.filter((row) => row.status === "failed").length,
  };
}

export async function releaseWorkerLeases(workerInstanceId: string): Promise<number> {
  const result = await pool.query(
    `
      UPDATE jobs
      SET status = CASE
            WHEN cancel_requested_at IS NOT NULL THEN 'cancelled'
            ELSE 'queued'
          END,
          error = CASE
            WHEN cancel_requested_at IS NOT NULL THEN 'Cancelled during worker shutdown'
            ELSE 'Worker shutdown released lease'
          END,
          next_attempt_at = now(),
          completed_at = CASE WHEN cancel_requested_at IS NOT NULL THEN now() ELSE completed_at END,
          locked_by = NULL,
          locked_at = NULL,
          heartbeat_at = NULL,
          lease_expires_at = NULL,
          updated_at = now()
      WHERE status = 'running' AND locked_by = $1
    `,
    [workerInstanceId],
  );
  return result.rowCount ?? 0;
}

export async function requestJobCancellation(jobId: string): Promise<DurableJobStatus | null> {
  const result = await pool.query<{ status: DurableJobStatus }>(
    `
      UPDATE jobs
      SET cancel_requested_at = now(),
          status = CASE WHEN status = 'queued' THEN 'cancelled' ELSE status END,
          completed_at = CASE WHEN status = 'queued' THEN now() ELSE completed_at END,
          error = CASE
            WHEN status = 'queued' THEN 'Cancelled by an administrator'
            ELSE 'Cancellation requested by an administrator'
          END,
          updated_at = now()
      WHERE id = $1 AND status IN ('queued', 'running')
      RETURNING status
    `,
    [jobId],
  );
  return result.rows[0]?.status ?? null;
}
