import { randomBytes } from "node:crypto";
import { runtimeEnv } from "../env";
import { captureException } from "./observability";

export interface TraceContext {
  traceId: string;
  spanId: string;
  traceFlags: "00" | "01";
}

export interface TelemetrySpan {
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  name: string;
  kind: "internal" | "server" | "client" | "producer" | "consumer";
  startedAtUnixNano: string;
  endedAtUnixNano: string;
  status: "unset" | "ok" | "error";
  attributes: Record<string, string | number | boolean>;
  events?: Array<{
    name: string;
    timeUnixNano: string;
    attributes?: Record<string, string | number | boolean>;
  }>;
}

const endpoint = runtimeEnv.OTEL_EXPORTER_OTLP_ENDPOINT?.replace(/\/$/, "");
const serviceName = runtimeEnv.OTEL_SERVICE_NAME ?? "ventureguide";
const maxQueue = Number(process.env.OTEL_MAX_QUEUE_SIZE ?? 2_000);
const batchSize = Number(process.env.OTEL_BATCH_SIZE ?? 100);
const flushIntervalMs = Number(process.env.OTEL_FLUSH_INTERVAL_MS ?? 5_000);
const exportTimeoutMs = Number(process.env.OTEL_EXPORT_TIMEOUT_MS ?? 5_000);
const queue: TelemetrySpan[] = [];
let flushTimer: ReturnType<typeof setInterval> | null = null;
let flushing = false;
let dropped = 0;

function hex(bytes: number): string {
  return randomBytes(bytes).toString("hex");
}

function unixNano(date = new Date()): string {
  return (BigInt(date.getTime()) * 1_000_000n).toString();
}

export function parseTraceparent(value: string | undefined): TraceContext | null {
  if (!value) return null;
  const match = /^00-([0-9a-f]{32})-([0-9a-f]{16})-([0-9a-f]{2})$/i.exec(value.trim());
  if (!match || /^0+$/.test(match[1]) || /^0+$/.test(match[2])) return null;
  return {
    traceId: match[1].toLowerCase(),
    spanId: match[2].toLowerCase(),
    traceFlags: match[3].toLowerCase() === "01" ? "01" : "00",
  };
}

export function createTraceContext(parent?: TraceContext | null): TraceContext {
  return {
    traceId: parent?.traceId ?? hex(16),
    spanId: hex(8),
    traceFlags: parent?.traceFlags ?? "01",
  };
}

export function formatTraceparent(context: TraceContext): string {
  return `00-${context.traceId}-${context.spanId}-${context.traceFlags}`;
}

function otlpValue(value: string | number | boolean): Record<string, unknown> {
  if (typeof value === "boolean") return { boolValue: value };
  if (typeof value === "number") {
    return Number.isInteger(value) ? { intValue: String(value) } : { doubleValue: value };
  }
  return { stringValue: value };
}

function attributes(values: Record<string, string | number | boolean>) {
  return Object.entries(values).map(([key, value]) => ({
    key,
    value: otlpValue(value),
  }));
}

function otlpSpan(span: TelemetrySpan) {
  const kind = {
    internal: 1,
    server: 2,
    client: 3,
    producer: 4,
    consumer: 5,
  }[span.kind];
  return {
    traceId: span.traceId,
    spanId: span.spanId,
    parentSpanId: span.parentSpanId,
    name: span.name,
    kind,
    startTimeUnixNano: span.startedAtUnixNano,
    endTimeUnixNano: span.endedAtUnixNano,
    attributes: attributes(span.attributes),
    events: span.events?.map((event) => ({
      name: event.name,
      timeUnixNano: event.timeUnixNano,
      attributes: attributes(event.attributes ?? {}),
    })),
    status: {
      code: span.status === "error" ? 2 : span.status === "ok" ? 1 : 0,
    },
  };
}

async function exportBatch(batch: TelemetrySpan[]): Promise<void> {
  if (!endpoint || batch.length === 0) return;
  const response = await fetch(`${endpoint}/v1/traces`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      resourceSpans: [
        {
          resource: {
            attributes: attributes({
              "service.name": serviceName,
              "service.version": process.env.RELEASE_SHA ?? "development",
              "deployment.environment": runtimeEnv.NODE_ENV,
            }),
          },
          scopeSpans: [
            {
              scope: { name: "ventureguide.runtime", version: "1.0.0" },
              spans: batch.map(otlpSpan),
            },
          ],
        },
      ],
    }),
    signal: AbortSignal.timeout(exportTimeoutMs),
  });
  if (!response.ok) {
    throw new Error(`OTLP trace export returned HTTP ${response.status}`);
  }
}

export async function flushTelemetry(): Promise<void> {
  if (flushing || !endpoint || queue.length === 0) return;
  flushing = true;
  const batch = queue.splice(0, Math.max(1, batchSize));
  try {
    await exportBatch(batch);
  } catch (error) {
    captureException(error, "telemetry.export", {
      batchSize: batch.length,
      dropped,
    });
  } finally {
    flushing = false;
  }
}

function ensureFlushTimer(): void {
  if (!endpoint || flushTimer) return;
  flushTimer = setInterval(() => void flushTelemetry(), flushIntervalMs);
  flushTimer.unref();
}

export function recordSpan(span: TelemetrySpan): void {
  if (!endpoint) return;
  if (queue.length >= maxQueue) {
    queue.shift();
    dropped += 1;
  }
  queue.push(span);
  ensureFlushTimer();
  if (queue.length >= batchSize) void flushTelemetry();
}

export function startSpan(input: {
  name: string;
  kind?: TelemetrySpan["kind"];
  parent?: TraceContext | null;
  attributes?: Record<string, string | number | boolean>;
}) {
  const context = createTraceContext(input.parent);
  const startedAt = new Date();
  const events: NonNullable<TelemetrySpan["events"]> = [];
  let ended = false;

  return {
    context,
    traceparent: formatTraceparent(context),
    addEvent(name: string, eventAttributes: Record<string, string | number | boolean> = {}) {
      events.push({ name, timeUnixNano: unixNano(), attributes: eventAttributes });
    },
    end(
      status: TelemetrySpan["status"] = "ok",
      finalAttributes: Record<string, string | number | boolean> = {},
    ) {
      if (ended) return;
      ended = true;
      recordSpan({
        traceId: context.traceId,
        spanId: context.spanId,
        parentSpanId: input.parent?.spanId,
        name: input.name,
        kind: input.kind ?? "internal",
        startedAtUnixNano: unixNano(startedAt),
        endedAtUnixNano: unixNano(),
        status,
        attributes: { ...(input.attributes ?? {}), ...finalAttributes },
        events,
      });
    },
  };
}

export async function traced<T>(
  input: Parameters<typeof startSpan>[0],
  operation: (context: TraceContext) => Promise<T>,
): Promise<T> {
  const span = startSpan(input);
  try {
    const result = await operation(span.context);
    span.end("ok");
    return result;
  } catch (error) {
    span.addEvent("exception", {
      "exception.type": error instanceof Error ? error.name : "unknown",
      "exception.message": error instanceof Error ? error.message : String(error),
    });
    span.end("error");
    throw error;
  }
}

export function telemetrySnapshot() {
  return {
    enabled: Boolean(endpoint),
    endpointConfigured: Boolean(endpoint),
    queued: queue.length,
    dropped,
    serviceName,
  };
}

export async function shutdownTelemetry(): Promise<void> {
  if (flushTimer) clearInterval(flushTimer);
  flushTimer = null;
  while (queue.length > 0) await flushTelemetry();
}
