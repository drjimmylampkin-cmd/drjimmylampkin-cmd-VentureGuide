import type {
  MicroTaskName,
  MicroTaskResult,
} from "./workflow-types";
import { captureException } from "../lib/observability";

export type MicroTaskHandler = (
  input: Record<string, unknown>,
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

  try {
    const data = await handler(input);
    return {
      task,
      ok: true,
      data,
      durationMs: Date.now() - startedAt,
      warnings: [],
    };
  } catch (error) {
    captureException(error, "microtask.failed", { task });

    return {
      task,
      ok: false,
      error: error instanceof Error ? error.message : String(error),
      durationMs: Date.now() - startedAt,
      warnings: ["task_failed"],
    };
  }
}
