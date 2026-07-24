import type {
  MicroTaskName,
  MicroTaskResult,
} from "./workflow-types";
import { captureException } from "../lib/observability";

export interface MicroTaskExecutionContext {
  signal?: AbortSignal;
  jobId?: string;
  workflowRunId?: string;
  idempotencyKey?: string;
}

export type MicroTaskHandler = (
  input: Record<string, unknown>,
  context: MicroTaskExecutionContext,
) => Promise<unknown>;

const handlers = new Map<MicroTaskName, MicroTaskHandler>();

export function registerMicroTask(
  name: MicroTaskName,
  handler: MicroTaskHandler,
): void {
  handlers.set(name, handler);
}

export function listMicroTasks(): string[] {
  return Array.from(handlers.keys()).sort();
}

export async function runMicroTask(
  task: MicroTaskName,
  input: Record<string, unknown>,
  context: MicroTaskExecutionContext = {},
): Promise<MicroTaskResult> {
  const startedAt = Date.now();
  const handler = handlers.get(task);

  if (!handler) {
    return {
      task,
      ok: false,
      error: `No microtask registered for ${task}`,
      durationMs: Date.now() - startedAt,
      warnings: ["missing_handler"],
    };
  }

  if (context.signal?.aborted) {
    return {
      task,
      ok: false,
      error: "Microtask cancelled before execution",
      durationMs: Date.now() - startedAt,
      warnings: ["cancelled"],
    };
  }

  try {
    const data = await handler(input, context);
    if (context.signal?.aborted) {
      return {
        task,
        ok: false,
        error: "Microtask cancelled during execution",
        durationMs: Date.now() - startedAt,
        warnings: ["cancelled"],
      };
    }
    return {
      task,
      ok: true,
      data,
      durationMs: Date.now() - startedAt,
      warnings: [],
    };
  } catch (error) {
    captureException(error, "microtask.failed", {
      task,
      jobId: context.jobId,
      workflowRunId: context.workflowRunId,
    });

    return {
      task,
      ok: false,
      error: error instanceof Error ? error.message : String(error),
      durationMs: Date.now() - startedAt,
      warnings: [context.signal?.aborted ? "cancelled" : "task_failed"],
    };
  }
}
