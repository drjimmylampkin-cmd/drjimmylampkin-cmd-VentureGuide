/** Action analytics rollup worker with health, readiness, and metrics probes. */
import { sql } from "drizzle-orm";
import { db } from "../db";
import {
  computeActionRollups,
  getBucketRange,
  type RollupGranularity,
} from "../engines/actions/action-rollup-engine";
import { captureException, captureMessage } from "../lib/observability";
import { WorkerMonitor } from "./worker-health-server";

const intervalMs = Math.max(5_000, Number(process.env.ACTION_ROLLUP_INTERVAL_MS ?? 300_000));
const healthPort = Number(process.env.WORKER_HEALTH_PORT ?? 9_002);
const granularities: RollupGranularity[] = ["hour", "day"];

let stopped = false;
let currentTick: Promise<void> | null = null;

const monitor = new WorkerMonitor({
  worker: "action-rollups",
  port: healthPort,
  readiness: async () => {
    await db.execute(sql`SELECT 1`);
    return { granularities };
  },
});

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function runActionRollupOnce(now?: Date): Promise<number> {
  let persisted = 0;
  for (const granularity of granularities) {
    const { bucketStart, bucketEnd } = getBucketRange({ granularity, now });
    const result = await computeActionRollups({
      granularity,
      bucketStart,
      bucketEnd,
    });
    persisted += result.actionRows + result.outboundRows;
    captureMessage(
      "info",
      "action-rollup.persisted",
      `Persisted ${granularity} rollup: ${result.actionRows} action rows, ${result.outboundRows} outbound rows`,
    );
  }
  return persisted;
}

async function tick(): Promise<void> {
  monitor.markCycleStart();
  const persisted = await runActionRollupOnce();
  monitor.markSuccess(persisted, { granularities });
}

async function loop(): Promise<void> {
  await monitor.start();
  monitor.markReady();
  captureMessage(
    "info",
    "action-rollup.start",
    `Action rollup started (interval=${intervalMs}ms, granularities=${granularities.join(",")})`,
  );

  while (!stopped) {
    currentTick = tick();
    try {
      await currentTick;
    } catch (error) {
      monitor.markError(error);
      captureException(error, "action-rollup.loop");
    } finally {
      currentTick = null;
    }
    if (!stopped) await sleep(intervalMs);
  }
}

async function shutdown(signal: string): Promise<void> {
  if (stopped) return;
  stopped = true;
  monitor.markStopping();
  captureMessage("info", "action-rollup.signal", `${signal} received — draining rollup worker`);
  if (currentTick) {
    await Promise.race([
      currentTick.catch(() => undefined),
      sleep(Number(process.env.WORKER_SHUTDOWN_TIMEOUT_MS ?? 30_000)),
    ]);
  }
  await monitor.stop();
  process.exit(0);
}

if (process.env.NODE_ENV !== "test") {
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
  process.on("SIGINT", () => void shutdown("SIGINT"));
  void loop().catch((error) => {
    monitor.markError(error);
    captureException(error, "action-rollup.fatal");
    process.exit(1);
  });
}
