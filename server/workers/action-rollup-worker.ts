/**
 * Action rollup worker.
 *
 * Periodically aggregates action_events into action-type and target-type
 * buckets so the admin analytics endpoints don't have to scan the whole
 * table on every request. For now this writes structured log lines so
 * ops can ship them to whatever metrics backend is configured; the same
 * loop is where a future `action_rollups` table would be populated.
 */
import { sql } from "drizzle-orm";
import { db } from "../db";
import { actionEvents } from "@shared/schema";
import { captureException, captureMessage } from "../lib/observability";

const intervalMs = Number(process.env.ACTION_ROLLUP_INTERVAL_MS ?? 300_000);

let stopped = false;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function runActionRollupOnce(): Promise<{
  generatedAt: string;
  rows: Array<{
    actionType: string;
    targetType: string;
    count: number;
  }>;
}> {
  const rows = await db
    .select({
      actionType: actionEvents.actionType,
      targetType: actionEvents.targetType,
      count: sql<number>`count(*)::int`,
    })
    .from(actionEvents)
    .groupBy(actionEvents.actionType, actionEvents.targetType);

  return {
    generatedAt: new Date().toISOString(),
    rows,
  };
}

async function loop(): Promise<void> {
  captureMessage(
    "info",
    "action-rollup.start",
    `Action rollup loop started (interval=${intervalMs}ms)`,
  );
  while (!stopped) {
    try {
      const rollup = await runActionRollupOnce();
      captureMessage(
        "info",
        "action-rollup.tick",
        `Rolled up ${rollup.rows.length} (action_type, target_type) buckets`,
      );
    } catch (error) {
      captureException(error, "action-rollup.loop");
    }
    await sleep(intervalMs);
  }
  captureMessage("info", "action-rollup.stop", "Action rollup exited cleanly");
}

function shutdown(signal: string): void {
  captureMessage(
    "info",
    "action-rollup.signal",
    `${signal} received — stopping action rollup`,
  );
  stopped = true;
  setTimeout(() => process.exit(0), 1_000).unref();
}

if (process.env.NODE_ENV !== "test") {
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
  void loop();
}
