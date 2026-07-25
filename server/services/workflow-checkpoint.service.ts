import { createHash } from "node:crypto";
import { pool } from "../db";

function hashInput(input: Record<string, unknown>): string {
  return createHash("sha256")
    .update(JSON.stringify(input, Object.keys(input).sort()))
    .digest("hex");
}

export async function startWorkflowCheckpoint(input: {
  workflowRunId: string;
  jobId?: string;
  taskName: string;
  taskOrder: number;
  taskInput: Record<string, unknown>;
}): Promise<void> {
  await pool.query(
    `
      INSERT INTO workflow_checkpoints (
        workflow_run_id, job_id, task_name, task_order, status,
        input_hash, started_at, updated_at
      ) VALUES ($1, $2, $3, $4, 'running', $5, now(), now())
      ON CONFLICT (workflow_run_id, task_name)
      DO UPDATE SET
        job_id = EXCLUDED.job_id,
        task_order = EXCLUDED.task_order,
        status = 'running',
        input_hash = EXCLUDED.input_hash,
        result = NULL,
        error = NULL,
        started_at = now(),
        completed_at = NULL,
        updated_at = now()
    `,
    [
      input.workflowRunId,
      input.jobId ?? null,
      input.taskName,
      input.taskOrder,
      hashInput(input.taskInput),
    ],
  );
}

export async function completeWorkflowCheckpoint(input: {
  workflowRunId: string;
  taskName: string;
  result: Record<string, unknown>;
}): Promise<void> {
  await pool.query(
    `
      UPDATE workflow_checkpoints
      SET status = 'completed',
          result = $3::jsonb,
          error = NULL,
          completed_at = now(),
          updated_at = now()
      WHERE workflow_run_id = $1 AND task_name = $2
    `,
    [input.workflowRunId, input.taskName, JSON.stringify(input.result)],
  );
}

export async function failWorkflowCheckpoint(input: {
  workflowRunId: string;
  taskName: string;
  error: string;
}): Promise<void> {
  await pool.query(
    `
      UPDATE workflow_checkpoints
      SET status = 'failed',
          error = $3,
          completed_at = now(),
          updated_at = now()
      WHERE workflow_run_id = $1 AND task_name = $2
    `,
    [input.workflowRunId, input.taskName, input.error.slice(0, 8_000)],
  );
}

export async function cancelRemainingWorkflowCheckpoints(input: {
  workflowRunId: string;
  afterTaskOrder: number;
  taskNames: string[];
}): Promise<void> {
  const remaining = input.taskNames.slice(input.afterTaskOrder + 1);
  if (remaining.length === 0) return;
  await pool.query(
    `
      INSERT INTO workflow_checkpoints (
        workflow_run_id, task_name, task_order, status, updated_at
      )
      SELECT $1, task_name, task_order, 'cancelled', now()
      FROM unnest($2::text[], $3::int[]) AS pending(task_name, task_order)
      ON CONFLICT (workflow_run_id, task_name)
      DO UPDATE SET status = 'cancelled', updated_at = now()
      WHERE workflow_checkpoints.status IN ('pending', 'running')
    `,
    [
      input.workflowRunId,
      remaining,
      remaining.map((_name, index) => input.afterTaskOrder + 1 + index),
    ],
  );
}

export async function listWorkflowCheckpoints(workflowRunId: string): Promise<unknown[]> {
  const result = await pool.query(
    `
      SELECT id, workflow_run_id, job_id, task_name, task_order, status,
             input_hash, result, error, started_at, completed_at, updated_at
      FROM workflow_checkpoints
      WHERE workflow_run_id = $1
      ORDER BY task_order ASC
    `,
    [workflowRunId],
  );
  return result.rows;
}
