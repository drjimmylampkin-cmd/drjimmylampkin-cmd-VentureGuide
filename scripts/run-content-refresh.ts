#!/usr/bin/env tsx
/**
 * Standalone content-refresh runner.
 *
 * Runs the funding / compliance / resource agents in sequence and exits
 * non-zero if any agent fails. Designed for use from a scheduled GitHub
 * Actions workflow or `cron` so the production database stays in sync with
 * the latest authoritative data.
 *
 * Required env: DATABASE_URL, plus an OpenAI key (OPENAI_API_KEY or
 * AI_INTEGRATIONS_OPENAI_API_KEY). Without an OpenAI key the script
 * prints a warning and exits 0 — appropriate for CI dry-runs.
 */

import { runFundingAgent } from "../server/fundingAgent";
import { runComplianceAgent } from "../server/complianceAgent";
import { runResourceAgent } from "../server/resourceAgent";
import { hasOpenAIConfig } from "../server/startupTasks";
import { pool } from "../server/db";

interface AgentRun {
  name: "funding" | "compliance" | "resources";
  status: "ok" | "error";
  durationMs: number;
  added?: number;
  errors?: string[];
  message?: string;
}

async function timed(
  name: AgentRun["name"],
  fn: () => Promise<{ added: number; errors: string[] }>,
): Promise<AgentRun> {
  const start = Date.now();
  try {
    const result = await fn();
    return {
      name,
      status: "ok",
      durationMs: Date.now() - start,
      added: result.added,
      errors: result.errors,
    };
  } catch (error) {
    return {
      name,
      status: "error",
      durationMs: Date.now() - start,
      message: error instanceof Error ? error.message : String(error),
    };
  }
}

async function main(): Promise<number> {
  if (!hasOpenAIConfig()) {
    console.warn(
      "[content-refresh] No OpenAI key configured. Skipping agent runs.",
    );
    return 0;
  }

  const runs: AgentRun[] = [];
  runs.push(await timed("funding", runFundingAgent));
  runs.push(await timed("compliance", runComplianceAgent));
  runs.push(await timed("resources", runResourceAgent));

  for (const run of runs) {
    if (run.status === "ok") {
      console.log(
        `[content-refresh] ${run.name}: added=${run.added ?? 0} errors=${(run.errors ?? []).length} duration=${run.durationMs}ms`,
      );
      for (const err of run.errors ?? []) {
        console.warn(`[content-refresh] ${run.name} non-fatal: ${err}`);
      }
    } else {
      console.error(
        `[content-refresh] ${run.name} FAILED in ${run.durationMs}ms: ${run.message}`,
      );
    }
  }

  return runs.some((r) => r.status === "error") ? 1 : 0;
}

main()
  .then(async (code) => {
    await pool.end().catch(() => undefined);
    process.exit(code);
  })
  .catch(async (error) => {
    console.error("[content-refresh] fatal error", error);
    await pool.end().catch(() => undefined);
    process.exit(2);
  });
