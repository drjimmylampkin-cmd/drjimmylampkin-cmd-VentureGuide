/**
 * Action rollup worker.
 *
 * Periodically computes hourly + daily rollups from action_events and
 * outbound_link_events and upserts them into the action_rollups table.
 * Admin dashboards read pre-aggregated rows instead of scanning the
 * raw event tables on every request.
 */
import {
  computeActionRollups,
  getBucketRange,
  type RollupGranularity,
} from "../engines/actions/action-rollup-engine";
import { captureException, captureMessage } from "../lib/observability";

const intervalMs = Number(process.env.ACTION_ROLLUP_INTERVAL_MS ?? 300_000);
const granularities: RollupGranularity[] = ["hour", "day"];

let stopped = false;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function runActionRollupOnce(now?: Date): Promise<void> {
  for (const granularity of granularities) {
    const { bucketStart, bucketEnd } = getBucketRange({ granularity, now });
    const result = await computeActionRollups({
      granularity,
      bucketStart,
      bucketEnd,
    });
    captureMessage(
      "info",
      "action-rollup.persisted",
      `Persisted ${granularity} rollup: ${result.actionRows} action rows, ${result.outboundRows} outbound rows`,
    );
  }
}

async function loop(): Promise<void> {
  captureMessage(
    "info",
    "action-rollup.start",
    `Action rollup loop started (interval=${intervalMs}ms, granularities=${granularities.join(",")})`,
  );
  while (!stopped) {
    try {
      await runActionRollupOnce();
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
