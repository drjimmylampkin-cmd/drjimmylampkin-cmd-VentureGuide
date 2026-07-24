/** AI-focused durable-job worker with isolated routing and health probes. */
import { sql } from "drizzle-orm";
import { db } from "../db";
import { captureException, captureMessage } from "../lib/observability";
import { getQueueMetrics } from "../services/job-operations.service";
import {
  recoverExpiredJobLeases,
  releaseWorkerLeases,
  runDueJobsOnce,
} from "./job-runner";
import { WorkerMonitor } from "./worker-health-server";

const intervalMs = Math.max(500, Number(process.env.AI_WORKER_POLL_INTERVAL_MS ?? 10_000));
const batchSize = Math.max(1, Number(process.env.AI_WORKER_BATCH_SIZE ?? 5));
const concurrency = Math.max(1, Number(process.env.AI_WORKER_CONCURRENCY ?? 2));
const timeoutMs = Math.max(1_000, Number(process.env.AI_WORKER_JOB_TIMEOUT_MS ?? 10 * 60_000));
const leaseMs = Math.max(
  10_000,
  Number(process.env.AI_WORKER_LEASE_MS ?? Math.min(timeoutMs + 30_000, 20 * 60_000)),
);
const healthPort = Number(process.env.WORKER_HEALTH_PORT ?? 9_001);
const allowedTypes = (
  process.env.AI_WORKER_ALLOWED_TYPES ??
  "funding.refresh,resources.refresh,content.refresh,workflow.ml_scoring,workflow.document_package"
)
  .split(",")
  .map((value) => value.trim())
  .filter(Boolean);
const instanceId =
  process.env.WORKER_INSTANCE_ID ??
  process.env.HOSTNAME ??
  `ai-jobs-${process.pid}`;

let stopped = false;
let currentTick: Promise<void> | null = null;

const monitor = new WorkerMonitor({
  worker: "ai-jobs",
  port: healthPort,
  instanceId,
  readiness: async () => {
    await db.execute(sql`SELECT 1`);
    return { queue: await getQueueMetrics(), allowedTypes, leaseMs };
  },
});

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function tick(): Promise<void> {
  monitor.markCycleStart();
  const processed = await runDueJobsOnce(batchSize, {
    concurrency,
    timeoutMs,
    leaseMs,
    workerInstanceId: instanceId,
    allowedTypes,
  });
  monitor.markSuccess(processed, {
    queue: await getQueueMetrics(),
    allowedTypes,
    leaseMs,
  });
  if (processed > 0) {
    captureMessage(
      "info",
      "ai-worker.batch",
      `AI worker processed ${processed} jobs this tick`,
      { instanceId },
    );
  }
}

async function loop(): Promise<void> {
  await monitor.start();
  const recovered = await recoverExpiredJobLeases();
  monitor.markReady();
  captureMessage(
    "info",
    "ai-worker.start",
    `AI worker started (interval=${intervalMs}ms, batch=${batchSize}, concurrency=${concurrency}, lease=${leaseMs}ms, requeued=${recovered.requeued}, deadLettered=${recovered.deadLettered})`,
    { allowedTypes, instanceId },
  );

  while (!stopped) {
    currentTick = tick();
    try {
      await currentTick;
    } catch (error) {
      monitor.markError(error);
      captureException(error, "ai-worker.loop", { instanceId });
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
  captureMessage("info", "ai-worker.signal", `${signal} received — draining AI worker`, {
    instanceId,
  });
  if (currentTick) {
    await Promise.race([
      currentTick.catch(() => undefined),
      sleep(Number(process.env.WORKER_SHUTDOWN_TIMEOUT_MS ?? 30_000)),
    ]);
  }
  await releaseWorkerLeases(instanceId).catch((error) => {
    captureException(error, "ai-worker.release_leases", { instanceId });
    return 0;
  });
  await monitor.stop();
  process.exit(0);
}

process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));

void loop().catch((error) => {
  monitor.markError(error);
  captureException(error, "ai-worker.fatal", { instanceId });
  process.exit(1);
});
