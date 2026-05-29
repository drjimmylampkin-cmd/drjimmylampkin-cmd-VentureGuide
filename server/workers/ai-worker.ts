/**
 * AI-focused worker.
 *
 * Shares the same job runner as the general worker, but tuned for AI
 * jobs (smaller batch, possibly different polling cadence). Deploy this
 * as its own process so funding.refresh / resources.refresh / pipeline
 * jobs run on a worker isolated from general background activity.
 */
import { runDueJobsOnce } from "./job-runner";
import { captureException, captureMessage } from "../lib/observability";

const intervalMs = Number(process.env.AI_WORKER_POLL_INTERVAL_MS ?? 10_000);
const batchSize = Number(process.env.AI_WORKER_BATCH_SIZE ?? 5);

let stopped = false;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function loop(): Promise<void> {
  captureMessage(
    "info",
    "ai-worker.start",
    `AI worker loop started (interval=${intervalMs}ms, batch=${batchSize})`,
  );
  while (!stopped) {
    try {
      const processed = await runDueJobsOnce(batchSize);
      if (processed > 0) {
        captureMessage(
          "info",
          "ai-worker.batch",
          `AI worker processed ${processed} jobs this tick`,
        );
      }
    } catch (error) {
      captureException(error, "ai-worker.loop");
    }
    await sleep(intervalMs);
  }
  captureMessage("info", "ai-worker.stop", "AI worker loop exited cleanly");
}

function shutdown(signal: string): void {
  captureMessage(
    "info",
    "ai-worker.signal",
    `${signal} received — stopping AI worker loop`,
  );
  stopped = true;
  setTimeout(() => process.exit(0), 1_000).unref();
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

void loop();
