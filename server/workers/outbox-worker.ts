/** Durable external-side-effect worker for transactional outbox events. */
import { eq } from "drizzle-orm";
import { db } from "../db";
import { notificationEvents } from "@shared/schema";
import { captureException, captureMessage } from "../lib/observability";
import {
  claimOutboxEvents,
  getOutboxMetrics,
  markOutboxDelivered,
  markOutboxFailed,
  recoverStaleOutboxLocks,
  type OutboxEvent,
} from "../services/outbox.service";
import { WorkerMonitor } from "./worker-health-server";

const intervalMs = Math.max(500, Number(process.env.OUTBOX_POLL_INTERVAL_MS ?? 2_000));
const batchSize = Math.max(1, Number(process.env.OUTBOX_BATCH_SIZE ?? 10));
const concurrency = Math.max(1, Number(process.env.OUTBOX_CONCURRENCY ?? 4));
const timeoutMs = Math.max(1_000, Number(process.env.OUTBOX_DELIVERY_TIMEOUT_MS ?? 15_000));
const healthPort = Number(process.env.WORKER_HEALTH_PORT ?? 9_003);
const instanceId =
  process.env.WORKER_INSTANCE_ID ??
  process.env.HOSTNAME ??
  `outbox-${process.pid}`;

let stopped = false;
let currentTick: Promise<void> | null = null;

const monitor = new WorkerMonitor({
  worker: "outbox",
  port: healthPort,
  instanceId,
  readiness: async () => ({ outbox: await getOutboxMetrics() }),
});

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function deliverEmailEvent(event: OutboxEvent): Promise<void> {
  const payload = event.payload as {
    webhookUrl?: unknown;
    notificationEventId?: unknown;
    requestId?: unknown;
    email?: unknown;
  };
  if (typeof payload.webhookUrl !== "string") {
    throw new Error("Outbox email event is missing webhookUrl");
  }
  if (!Number.isInteger(payload.notificationEventId)) {
    throw new Error("Outbox email event is missing notificationEventId");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  timeout.unref();
  try {
    const response = await fetch(payload.webhookUrl, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": event.idempotencyKey,
        ...(typeof payload.requestId === "string"
          ? { "X-Request-Id": payload.requestId }
          : {}),
      },
      body: JSON.stringify(payload.email ?? {}),
    });
    if (!response.ok) {
      const body = await response.text().catch(() => "");
      throw new Error(
        `Email webhook returned HTTP ${response.status}${body ? `: ${body.slice(0, 500)}` : ""}`,
      );
    }

    await db
      .update(notificationEvents)
      .set({ status: "sent", sentAt: new Date(), error: null })
      .where(eq(notificationEvents.id, Number(payload.notificationEventId)));
  } finally {
    clearTimeout(timeout);
  }
}

async function processEvent(event: OutboxEvent): Promise<void> {
  try {
    switch (event.eventType) {
      case "email.deliver":
        await deliverEmailEvent(event);
        break;
      default:
        throw new Error(`No outbox handler registered for ${event.eventType}`);
    }

    const delivered = await markOutboxDelivered({
      eventId: event.id,
      workerInstanceId: instanceId,
    });
    if (!delivered) {
      throw new Error(`Outbox lease was lost for event ${event.id}`);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await markOutboxFailed({ event, workerInstanceId: instanceId, error: message });

    const notificationEventId = Number(
      (event.payload as { notificationEventId?: unknown }).notificationEventId,
    );
    if (Number.isInteger(notificationEventId)) {
      await db
        .update(notificationEvents)
        .set({
          status: event.attempts >= event.maxAttempts ? "failed" : "queued",
          error: message.slice(0, 8_000),
        })
        .where(eq(notificationEvents.id, notificationEventId));
    }
    captureException(error, "outbox.delivery_failed", {
      eventId: event.id,
      eventType: event.eventType,
      attempt: event.attempts,
      maxAttempts: event.maxAttempts,
    });
  }
}

async function tick(): Promise<void> {
  monitor.markCycleStart();
  const events = await claimOutboxEvents({
    limit: batchSize,
    workerInstanceId: instanceId,
  });

  for (let offset = 0; offset < events.length; offset += concurrency) {
    await Promise.all(events.slice(offset, offset + concurrency).map(processEvent));
  }

  monitor.markSuccess(events.length, { outbox: await getOutboxMetrics() });
  if (events.length > 0) {
    captureMessage("info", "outbox.batch", `Processed ${events.length} outbox events`, {
      instanceId,
    });
  }
}

async function loop(): Promise<void> {
  await monitor.start();
  const recovered = await recoverStaleOutboxLocks();
  monitor.markReady();
  captureMessage(
    "info",
    "outbox.start",
    `Outbox worker started (interval=${intervalMs}ms, batch=${batchSize}, concurrency=${concurrency}, recovered=${recovered})`,
    { instanceId },
  );

  while (!stopped) {
    currentTick = tick();
    try {
      await currentTick;
    } catch (error) {
      monitor.markError(error);
      captureException(error, "outbox.loop", { instanceId });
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
  captureMessage("info", "outbox.signal", `${signal} received — draining outbox worker`, {
    instanceId,
  });
  if (currentTick) {
    await Promise.race([
      currentTick.catch(() => undefined),
      sleep(Number(process.env.WORKER_SHUTDOWN_TIMEOUT_MS ?? 30_000)),
    ]);
  }
  await monitor.stop();
  process.exit(0);
}

process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));

void loop().catch((error) => {
  monitor.markError(error);
  captureException(error, "outbox.fatal", { instanceId });
  process.exit(1);
});
