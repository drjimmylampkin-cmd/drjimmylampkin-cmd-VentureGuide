/**
 * Standalone worker entrypoint.
 *
 * Run with `npm run worker` (or `npm run worker:dev`) so background
 * jobs execute in a process separate from the web server. The web
 * server still has a best-effort `resumePendingJobs()` path for
 * legacy reasons, but production deployments should rely on this
 * worker for durable job execution.
 */
import { runDueJobsOnce } from "./job-runner";
import { captureException, captureMessage } from "../lib/observability";

const intervalMs = Number(process.env.WORKER_POLL_INTERVAL_MS ?? 10_000);

let stopped = false;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function loop(): Promise<void> {
  captureMessage("info", "worker.start", `Worker loop started (interval=${intervalMs}ms)`);
  while (!stopped) {
    try {
      const processed = await runDueJobsOnce();
      if (processed > 0) {
        captureMessage(
          "info",
          "worker.batch",
          `Processed ${processed} jobs in this tick`,
        );
      }
    } catch (error) {
      captureException(error, "worker.loop");
    }
    await sleep(intervalMs);
  }
  captureMessage("info", "worker.stop", "Worker loop exited cleanly");
}

function shutdown(signal: string): void {
  captureMessage("info", "worker.signal", `${signal} received — stopping worker loop`);
  stopped = true;
  setTimeout(() => process.exit(0), 1_000).unref();
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

void loop();
