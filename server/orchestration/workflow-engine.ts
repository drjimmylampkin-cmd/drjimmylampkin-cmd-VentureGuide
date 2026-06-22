import type {
  MicroTaskName,
  MicroTaskResult,
  WorkflowName,
  WorkflowRunResult,
} from "./workflow-types";
import { runMicroTask } from "./microtask-registry";
import { registerDefaultMicroTasks } from "./register-microtasks";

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

export async function runWorkflowSync(args: {
  workflow: WorkflowName;
  input: Record<string, unknown>;
  shadowMl?: boolean;
}): Promise<WorkflowRunResult> {
  registerDefaultMicroTasks();

  const startedAt = new Date().toISOString();
  const plan = workflowPlans[args.workflow];

  if (!plan) {
    return {
      workflow: args.workflow,
      ok: false,
      mode: "sync",
      results: [],
      warnings: [`Unknown workflow: ${args.workflow}`],
      startedAt,
      completedAt: new Date().toISOString(),
    };
  }

  const results: MicroTaskResult[] = [];

  for (const task of plan) {
    if (task === "ml.predict" && args.shadowMl !== false) {
      const result = await runMicroTask(task, {
        ...args.input,
        shadow: true,
      });

      results.push({
        ...result,
        warnings: [...result.warnings, "shadow_ml"],
      });

      continue;
    }

    const result = await runMicroTask(task, args.input);
    results.push(result);

    if (!result.ok && task !== "ml.predict") {
      break;
    }
  }

  return {
    workflow: args.workflow,
    ok: results.every((r) => r.ok || r.task === "ml.predict"),
    mode: "sync",
    results,
    warnings: results.flatMap((r) => r.warnings),
    startedAt,
    completedAt: new Date().toISOString(),
  };
}
