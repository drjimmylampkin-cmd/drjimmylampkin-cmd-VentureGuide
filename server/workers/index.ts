/**
 * Standalone durable-job worker.
 *
 * Deploy independently from the web process. The worker exposes liveness,
 * readiness, and Prometheus-compatible metrics on WORKER_HEALTH_PORT.
 */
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

const intervalMs = Math.max(500, Number(process.env.WORKER_POLL_INTERVAL_MS ?? 10_000));
const batchSize = Math.max(1, Number(process.env.WORKER_BATCH_SIZE ?? 10));
const concurrency = Math.max(1, Number(process.env.WORKER_CONCURRENCY ?? 4));
const timeoutMs = Math.max(1_000, Number(process.env.WORKER_JOB_TIMEOUT_MS ?? 5 * 60_000));
const leaseMs = Math.max(
  10_000,
  Number(process.env.WORKER_LEASE_MS ?? Math.min(timeoutMs + 30_000, 15 * 60_000)),
);
const healthPort = Number(process.env.WORKER_HEALTH_PORT ?? 9_000);
const allowedTypes = (process.env.WORKER_ALLOWED_TYPES ?? "")
  .split(",")
  .map((value) => value.trim())
  .filter(Boolean);
const instanceId =
  process.env.WORKER_INSTANCE_ID ??
  process.env.HOSTNAME ??
  `durable-jobs-${process.pid}`;

let stopped = false;
let currentTick: Promise<void> | null = null;

const monitor = new WorkerMonitor({
  worker: "durable-jobs",
  port: healthPort,
  instanceId,
  readiness: async () => {
    await db.execute(sql`SELECT 1`);
    return {
      queue: await getQueueMetrics(),
      leaseMs,
      allowedTypes: allowedTypes.length > 0 ? allowedTypes : "all",
    };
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
    allowedTypes: allowedTypes.length > 0 ? allowedTypes : undefined,
  });
  const queue = await getQueueMetrics();
  monitor.markSuccess(processed, {
    queue,
    leaseMs,
    allowedTypes: allowedTypes.length > 0 ? allowedTypes : "all",
  });

  if (processed > 0) {
    captureMessage(
      "info",
      "worker.batch",
      `Processed ${processed} jobs in this tick`,
      { queue, instanceId },
    );
  }

  const alertAgeSeconds = Number(process.env.WORKER_BACKLOG_ALERT_SECONDS ?? 300);
  if (
    queue.queued > 0 &&
    queue.oldestQueuedAgeSeconds !== null &&
    queue.oldestQueuedAgeSeconds >= alertAgeSeconds
  ) {
    captureMessage(
      "warn",
      "worker.backlog",
      `Oldest queued job is ${queue.oldestQueuedAgeSeconds}s old`,
      { queue, instanceId },
    );
  }
}

async function loop(): Promise<void> {
  await monitor.start();
  const recovered = await recoverExpiredJobLeases();
  monitor.markReady();
  captureMessage(
    "info",
    "worker.start",
    `Worker started (interval=${intervalMs}ms, batch=${batchSize}, concurrency=${concurrency}, timeout=${timeoutMs}ms, lease=${leaseMs}ms, requeued=${recovered.requeued}, deadLettered=${recovered.deadLettered})`,
    {
      instanceId,
      allowedTypes: allowedTypes.length > 0 ? allowedTypes : "all",
    },
  );

  while (!stopped) {
    currentTick = tick();
    try {
      await currentTick;
    } catch (error) {
      monitor.markError(error);
      captureException(error, "worker.loop", { instanceId });
    } finally {
      currentTick = null;
    }

    if (!stopped) await sleep(intervalMs);
  }

  captureMessage("info", "worker.stop", "Worker loop exited cleanly", {
    instanceId,
  });
}

async function shutdown(signal: string): Promise<void> {
  if (stopped) return;
  stopped = true;
  monitor.markStopping();
  captureMessage("info", "worker.signal", `${signal} received — draining worker`, {
    instanceId,
  });

  const drainTimeoutMs = Number(process.env.WORKER_SHUTDOWN_TIMEOUT_MS ?? 30_000);
  if (currentTick) {
    await Promise.race([
      currentTick.catch(() => undefined),
      sleep(drainTimeoutMs),
    ]);
  }

  const released = await releaseWorkerLeases(instanceId).catch((error) => {
    captureException(error, "worker.release_leases", { instanceId });
    return 0;
  });
  captureMessage("info", "worker.leases_released", `Released ${released} worker leases`, {
    instanceId,
  });

  await monitor.stop();
  process.exit(0);
}

process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));

void loop().catch((error) => {
  monitor.markError(error);
  captureException(error, "worker.fatal", { instanceId });
  process.exit(1);
});
