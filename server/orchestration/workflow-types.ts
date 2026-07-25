import { z } from "zod";

export const workflowNameSchema = z.enum([
  "business_launch",
  "funding_readiness",
  "compliance_review",
  "document_package",
  "ml_scoring",
]);

export type WorkflowName = z.infer<typeof workflowNameSchema>;

export const microTaskNameSchema = z.enum([
  "formation.plan",
  "formation.filing.prepare",
  "compliance.evaluate",
  "licenses.discover",
  "funding.eligibility.score",
  "documents.generate",
  "ai.agent.run",
  "ml.predict",
  "audit.record",
]);

export type MicroTaskName = z.infer<typeof microTaskNameSchema>;

export const workflowRunRequestSchema = z.object({
  workflow: workflowNameSchema,
  input: z.record(z.unknown()).default({}),
  mode: z.enum(["sync", "async"]).default("async"),
  shadowMl: z.boolean().default(true),
});

export type WorkflowRunRequest = z.infer<typeof workflowRunRequestSchema>;

export interface MicroTaskResult<T = unknown> {
  task: MicroTaskName;
  ok: boolean;
  data?: T;
  error?: string;
  durationMs: number;
  warnings: string[];
}

export interface WorkflowRunResult {
  workflow: WorkflowName;
  workflowRunId?: string;
  ok: boolean;
  mode: "sync" | "async";
  jobId?: string;
  results: MicroTaskResult[];
  warnings: string[];
  startedAt: string;
  completedAt?: string;
}
