/** Scheduled Stripe reconciliation worker guarded by a Postgres advisory lock. */
import { sql } from "drizzle-orm";
import { db, pool } from "../db";
import { reconcileAllStripeSubscriptions } from "../services/stripe-subscriptions";
import { getUncachableStripeClient } from "../stripeClient";
import { captureException, captureMessage } from "../lib/observability";
import { WorkerMonitor } from "./worker-health-server";

const intervalMs = Math.max(
  60_000,
  Number(process.env.STRIPE_RECONCILE_INTERVAL_MS ?? 900_000),
);
const healthPort = Number(process.env.WORKER_HEALTH_PORT ?? 9_003);
const ADVISORY_LOCK_KEY = "ventureguide.stripe.reconciliation";

let stopped = false;
let currentTick: Promise<void> | null = null;

const monitor = new WorkerMonitor({
  worker: "stripe-reconciliation",
  port: healthPort,
  readiness: async () => {
    await db.execute(sql`SELECT 1`);
    return { intervalMs };
  },
});

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface ReconciliationCycleResult {
  skipped: boolean;
  checked: number;
  failed: number;
}

/**
 * Reconciles every subscription once while holding a session-level advisory
 * lock, so exactly one replica performs the Stripe traffic per cycle.
 */
export async function runStripeReconciliationOnce(): Promise<ReconciliationCycleResult> {
  const client = await pool.connect();
  try {
    const lock = await client.query<{ acquired: boolean }>(
      "SELECT pg_try_advisory_lock(hashtext($1)) AS acquired",
      [ADVISORY_LOCK_KEY],
    );
    if (!lock.rows[0]?.acquired) {
      return { skipped: true, checked: 0, failed: 0 };
    }

    try {
      const result = await reconcileAllStripeSubscriptions(
        await getUncachableStripeClient(),
      );
      return {
        skipped: false,
        checked: result.checked,
        failed: result.failed.length,
      };
    } finally {
      await client.query("SELECT pg_advisory_unlock(hashtext($1))", [
        ADVISORY_LOCK_KEY,
      ]);
    }
  } finally {
    client.release();
  }
}

async function tick(): Promise<void> {
  monitor.markCycleStart();
  const result = await runStripeReconciliationOnce();
  if (result.skipped) {
    captureMessage(
      "info",
      "stripe-reconciliation.skipped",
      "Another replica holds the reconciliation lock; skipping this cycle.",
    );
    monitor.markSuccess(0, { skipped: true });
    return;
  }
  if (result.failed > 0) {
    captureMessage(
      "warn",
      "stripe-reconciliation.partial",
      `Reconciled ${result.checked} account(s); ${result.failed} failed and retry next cycle.`,
    );
  }
  monitor.markSuccess(result.checked, { failed: result.failed });
}

async function loop(): Promise<void> {
  await monitor.start();
  monitor.markReady();
  captureMessage(
    "info",
    "stripe-reconciliation.start",
    `Stripe reconciliation worker started (interval=${intervalMs}ms)`,
  );

  while (!stopped) {
    currentTick = tick();
    try {
      await currentTick;
    } catch (error) {
      monitor.markError(error);
      captureException(error, "stripe-reconciliation.loop");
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
  captureMessage(
    "info",
    "stripe-reconciliation.signal",
    `${signal} received — draining Stripe reconciliation worker`,
  );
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
    captureException(error, "stripe-reconciliation.fatal");
    process.exit(1);
  });
}
