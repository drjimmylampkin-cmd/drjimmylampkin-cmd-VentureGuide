/**
 * Redis Pub/Sub bridge for the in-process event bus.
 *
 * When enabled, every event emitted on the local `eventBus` is also
 * published to a Redis channel. Other replicas subscribed to the
 * channel re-emit the event locally so listeners on any pod see it.
 *
 * Honest scope of durability:
 *   - SURVIVES: events fired in one replica that need to be observed
 *     by another replica (e.g., a `partner.clicked` analytics handler
 *     running on a worker pod).
 *   - DOES NOT survive process restart of the only subscriber: pub/sub
 *     drops messages with no live consumer. Use BullMQ for at-least-
 *     once delivery where that matters.
 *
 * Enable via EVENT_BUS_REDIS=1 plus a working REDIS_URL. Disabled by
 * default so a missing Redis doesn't break local dev.
 */
import { randomBytes } from "node:crypto";
import { eventBus, type EventMap } from "./event-bus";
import { getRedisClient } from "./redis";
import { captureException, captureMessage } from "./observability";

type IORedisClient = import("ioredis").default;

const CHANNEL = process.env.EVENT_BUS_CHANNEL ?? "ventureguide:events";
// Unique tag per process so we can ignore our own publishes coming
// back over the subscribe socket.
const PROCESS_TAG = `${process.pid}-${randomBytes(4).toString("hex")}`;

let subscriber: IORedisClient | null = null;
let started = false;
let originalEmit: typeof eventBus.emit | null = null;

function isEnabled(): boolean {
  return (
    process.env.EVENT_BUS_REDIS === "1" ||
    process.env.EVENT_BUS_REDIS?.toLowerCase() === "true"
  );
}

interface WireFormat {
  v: 1;
  origin: string;
  event: keyof EventMap;
  payload: unknown;
  ts: number;
}

export async function initEventBusRedisBridge(): Promise<void> {
  if (!isEnabled()) return;
  if (started) return;

  const publisher = await getRedisClient();
  if (!publisher) {
    captureMessage(
      "warn",
      "event-bus.redis",
      "EVENT_BUS_REDIS set but Redis unavailable — bridge disabled.",
    );
    return;
  }

  // Need a SECOND connection for SUBSCRIBE (ioredis enforces this).
  subscriber = publisher.duplicate();
  await subscriber.subscribe(CHANNEL);
  subscriber.on("message", (_channel, raw) => {
    try {
      const msg = JSON.parse(raw) as WireFormat;
      if (msg.origin === PROCESS_TAG) return; // ignore our own publish
      if (!msg.event) return;
      // Use the original emit so we don't loop back through publish.
      (originalEmit ?? eventBus.emit.bind(eventBus))(
        msg.event,
        msg.payload as EventMap[typeof msg.event],
      );
    } catch (err) {
      captureException(err, "event-bus.redis", { channel: CHANNEL });
    }
  });

  // Wrap eventBus.emit to publish AFTER local dispatch. Save the original.
  originalEmit = eventBus.emit.bind(eventBus);
  eventBus.emit = function <K extends keyof EventMap>(
    event: K,
    payload: EventMap[K],
  ): boolean {
    const result = originalEmit!(event, payload);
    // Don't await — fire-and-forget; failures are logged.
    publisher
      .publish(
        CHANNEL,
        JSON.stringify({
          v: 1,
          origin: PROCESS_TAG,
          event,
          payload,
          ts: Date.now(),
        } satisfies WireFormat),
      )
      .catch((err) => {
        captureException(err, "event-bus.redis.publish", {
          channel: CHANNEL,
          event: String(event),
        });
      });
    return result;
  } as typeof eventBus.emit;

  started = true;
  captureMessage("info", "event-bus.redis", "Redis pub/sub bridge started", {
    channel: CHANNEL,
    processTag: PROCESS_TAG,
  });
}

export async function shutdownEventBusRedisBridge(): Promise<void> {
  if (subscriber) {
    try {
      await subscriber.unsubscribe(CHANNEL);
      await subscriber.quit();
    } catch (err) {
      // Subscriber may already be dropped (e.g., during test teardown).
      // Capture for observability but don't fail shutdown.
      captureException(err, "event-bus.redis.shutdown", { channel: CHANNEL });
    }
    subscriber = null;
  }
  if (originalEmit) {
    eventBus.emit = originalEmit;
    originalEmit = null;
  }
  started = false;
}

export function isEventBusRedisBridgeActive(): boolean {
  return started;
}
