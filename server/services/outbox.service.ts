import { randomInt } from "node:crypto";
import { pool } from "../db";

export interface OutboxEvent {
  id: string;
  aggregateType: string;
  aggregateId: string;
  eventType: string;
  idempotencyKey: string;
  payload: Record<string, unknown>;
  status: "pending" | "processing" | "delivered" | "failed" | "cancelled";
  attempts: number;
  maxAttempts: number;
  nextAttemptAt: Date;
  lockedBy: string | null;
  lockedAt: Date | null;
  deliveredAt: Date | null;
  lastError: string | null;
  createdAt: Date;
  updatedAt: Date;
}

interface OutboxRow {
  id: string;
  aggregate_type: string;
  aggregate_id: string;
  event_type: string;
  idempotency_key: string;
  payload: Record<string, unknown>;
  status: OutboxEvent["status"];
  attempts: number;
  max_attempts: number;
  next_attempt_at: Date;
  locked_by: string | null;
  locked_at: Date | null;
  delivered_at: Date | null;
  last_error: string | null;
  created_at: Date;
  updated_at: Date;
}

function mapRow(row: OutboxRow): OutboxEvent {
  return {
    id: row.id,
    aggregateType: row.aggregate_type,
    aggregateId: row.aggregate_id,
    eventType: row.event_type,
    idempotencyKey: row.idempotency_key,
    payload: row.payload,
    status: row.status,
    attempts: Number(row.attempts),
    maxAttempts: Number(row.max_attempts),
    nextAttemptAt: row.next_attempt_at,
    lockedBy: row.locked_by,
    lockedAt: row.locked_at,
    deliveredAt: row.delivered_at,
    lastError: row.last_error,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function claimOutboxEvents(input: {
  limit: number;
  workerInstanceId: string;
}): Promise<OutboxEvent[]> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query<OutboxRow>(
      `
        WITH candidates AS (
          SELECT id
          FROM outbox_events
          WHERE status IN ('pending', 'failed')
            AND next_attempt_at <= now()
            AND attempts < max_attempts
          ORDER BY next_attempt_at ASC, created_at ASC
          FOR UPDATE SKIP LOCKED
          LIMIT $1
        )
        UPDATE outbox_events AS event
        SET status = 'processing',
            attempts = event.attempts + 1,
            locked_by = $2,
            locked_at = now(),
            updated_at = now()
        FROM candidates
        WHERE event.id = candidates.id
        RETURNING event.*
      `,
      [Math.max(1, input.limit), input.workerInstanceId],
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

export async function markOutboxDelivered(input: {
  eventId: string;
  workerInstanceId: string;
}): Promise<boolean> {
  const result = await pool.query(
    `
      UPDATE outbox_events
      SET status = 'delivered',
          delivered_at = now(),
          locked_by = NULL,
          locked_at = NULL,
          last_error = NULL,
          updated_at = now()
      WHERE id = $1 AND status = 'processing' AND locked_by = $2
    `,
    [input.eventId, input.workerInstanceId],
  );
  return result.rowCount === 1;
}

function backoffMs(attempt: number): number {
  const base = Number(process.env.OUTBOX_RETRY_BASE_MS ?? 5_000);
  const max = Number(process.env.OUTBOX_RETRY_MAX_MS ?? 60 * 60_000);
  const exponential = Math.min(max, Math.max(500, base) * 2 ** Math.max(0, attempt - 1));
  return Math.min(max, exponential + randomInt(0, Math.max(1, Math.floor(exponential * 0.2))));
}

export async function markOutboxFailed(input: {
  event: OutboxEvent;
  workerInstanceId: string;
  error: string;
}): Promise<void> {
  const exhausted = input.event.attempts >= input.event.maxAttempts;
  await pool.query(
    `
      UPDATE outbox_events
      SET status = 'failed',
          next_attempt_at = CASE
            WHEN $4 THEN next_attempt_at
            ELSE now() + ($5::bigint * interval '1 millisecond')
          END,
          locked_by = NULL,
          locked_at = NULL,
          last_error = $3,
          updated_at = now()
      WHERE id = $1 AND status = 'processing' AND locked_by = $2
    `,
    [
      input.event.id,
      input.workerInstanceId,
      input.error.slice(0, 8_000),
      exhausted,
      exhausted ? 0 : backoffMs(input.event.attempts),
    ],
  );
}

export async function recoverStaleOutboxLocks(staleSeconds = 300): Promise<number> {
  const result = await pool.query(
    `
      UPDATE outbox_events
      SET status = 'failed',
          locked_by = NULL,
          locked_at = NULL,
          last_error = 'Recovered stale outbox lock',
          next_attempt_at = now(),
          updated_at = now()
      WHERE status = 'processing'
        AND locked_at < now() - ($1::int * interval '1 second')
    `,
    [Math.max(30, staleSeconds)],
  );
  return result.rowCount ?? 0;
}

export async function listOutboxEvents(input: {
  status?: string;
  limit?: number;
} = {}): Promise<OutboxEvent[]> {
  const result = await pool.query<OutboxRow>(
    `
      SELECT *
      FROM outbox_events
      WHERE ($1::text IS NULL OR status = $1)
      ORDER BY created_at DESC
      LIMIT $2
    `,
    [input.status ?? null, Math.max(1, Math.min(input.limit ?? 100, 500))],
  );
  return result.rows.map(mapRow);
}

export async function replayOutboxEvent(eventId: string): Promise<boolean> {
  const result = await pool.query(
    `
      UPDATE outbox_events
      SET status = 'pending',
          attempts = 0,
          next_attempt_at = now(),
          locked_by = NULL,
          locked_at = NULL,
          delivered_at = NULL,
          last_error = NULL,
          updated_at = now()
      WHERE id = $1 AND status IN ('failed', 'cancelled')
    `,
    [eventId],
  );
  return result.rowCount === 1;
}

export async function getOutboxMetrics(): Promise<Record<string, number>> {
  const result = await pool.query<{ status: string; value: number }>(
    `SELECT status, count(*)::int AS value FROM outbox_events GROUP BY status`,
  );
  return Object.fromEntries(result.rows.map((row) => [row.status, Number(row.value)]));
}
