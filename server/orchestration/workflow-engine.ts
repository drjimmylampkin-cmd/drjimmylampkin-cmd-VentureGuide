import type {
  MicroTaskName,
  MicroTaskResult,
  WorkflowName,
  WorkflowRunResult,
} from "./workflow-types";
import { runMicroTask } from "./microtask-registry";
import { registerDefaultMicroTasks } from "./register-microtasks";
import {
  cancelRemainingWorkflowCheckpoints,
  completeWorkflowCheckpoint,
  failWorkflowCheckpoint,
  startWorkflowCheckpoint,
} from "../services/workflow-checkpoint.service";

type WorkflowPlan = MicroTaskName[];

const workflowPlans: Record<WorkflowName, WorkflowPlan> = {
  business_launch: [
    "formation.plan",
    "licenses.discover",
    "compliance.evaluate",
    "funding.eligibility.score",
    "audit.record",
  ],

  funding_readiness: [
    "funding.eligibility.score",
    "ml.predict",
    "audit.record",
  ],

  compliance_review: [
    "licenses.discover",
    "compliance.evaluate",
    "audit.record",
  ],

  document_package: [
    "formation.plan",
    "documents.generate",
    "audit.record",
  ],

  ml_scoring: [
    "ml.predict",
    "audit.record",
  ],
};

export function getWorkflowPlan(workflow: WorkflowName): readonly MicroTaskName[] {
  return workflowPlans[workflow];
}

export async function runWorkflowSync(args: {
  workflow: WorkflowName;
  input: Record<string, unknown>;
  shadowMl?: boolean;
  signal?: AbortSignal;
  jobId?: string;
  workflowRunId?: string;
  idempotencyKey?: string;
}): Promise<WorkflowRunResult> {
  registerDefaultMicroTasks();

  const startedAt = new Date().toISOString();
  const plan = workflowPlans[args.workflow];

  if (!plan) {
    return {
      workflow: args.workflow,
      workflowRunId: args.workflowRunId,
      ok: false,
      mode: "sync",
      results: [],
      warnings: [`Unknown workflow: ${args.workflow}`],
      startedAt,
      completedAt: new Date().toISOString(),
    };
  }

  const results: MicroTaskResult[] = [];

  for (let taskOrder = 0; taskOrder < plan.length; taskOrder += 1) {
    const task = plan[taskOrder];
    if (args.signal?.aborted) {
      if (args.workflowRunId) {
        await cancelRemainingWorkflowCheckpoints({
          workflowRunId: args.workflowRunId,
          afterTaskOrder: taskOrder - 1,
          taskNames: [...plan],
        });
      }
      results.push({
        task,
        ok: false,
        error: "Workflow cancelled",
        durationMs: 0,
        warnings: ["cancelled"],
      });
      break;
    }

    const taskInput =
      task === "ml.predict" && args.shadowMl !== false
        ? { ...args.input, shadow: true }
        : args.input;

    if (args.workflowRunId) {
      await startWorkflowCheckpoint({
        workflowRunId: args.workflowRunId,
        jobId: args.jobId,
        taskName: task,
        taskOrder,
        taskInput,
      });
    }

    const result = await runMicroTask(task, taskInput, {
      signal: args.signal,
      jobId: args.jobId,
      workflowRunId: args.workflowRunId,
      idempotencyKey: args.idempotencyKey
        ? `${args.idempotencyKey}:${task}`
        : args.workflowRunId
          ? `${args.workflowRunId}:${task}`
          : undefined,
    });

    const normalizedResult =
      task === "ml.predict" && args.shadowMl !== false
        ? {
            ...result,
            warnings: Array.from(new Set([...result.warnings, "shadow_ml"])),
          }
        : result;

    results.push(normalizedResult);

    if (args.workflowRunId) {
      if (normalizedResult.ok) {
        await completeWorkflowCheckpoint({
          workflowRunId: args.workflowRunId,
          taskName: task,
          result: normalizedResult as unknown as Record<string, unknown>,
        });
      } else {
        await failWorkflowCheckpoint({
          workflowRunId: args.workflowRunId,
          taskName: task,
          error: normalizedResult.error ?? "Microtask failed",
        });
      }
    }

    if (!normalizedResult.ok && task !== "ml.predict") {
      if (args.workflowRunId) {
        await cancelRemainingWorkflowCheckpoints({
          workflowRunId: args.workflowRunId,
          afterTaskOrder: taskOrder,
          taskNames: [...plan],
        });
      }
      break;
    }
  }

  const ok = results.every((result) => result.ok || result.task === "ml.predict");
  const warnings = results.flatMap((result) => result.warnings);

  return {
    workflow: args.workflow,
    workflowRunId: args.workflowRunId,
    ok,
    mode: "sync",
    results,
    warnings,
    startedAt,
    completedAt: new Date().toISOString(),
  };
}
