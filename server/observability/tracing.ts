/**
 * OpenTelemetry tracing bootstrap.
 *
 * Opt-in via env vars. When OTEL_ENABLED is truthy, this initializes the
 * Node SDK with auto-instrumentations for HTTP, Express, PostgreSQL (pg),
 * and ioredis. Spans are exported over OTLP/HTTP to whatever endpoint
 * OTEL_EXPORTER_OTLP_ENDPOINT points at (Datadog, Honeycomb, Tempo,
 * Jaeger, Grafana Cloud — anything that speaks OTLP).
 *
 * Loaded LAZILY so it has zero cost when the env vars are not set and
 * so the OTel SDK can patch modules before they're required for the
 * first time. Import via `await initTracing()` early in server/index.ts.
 *
 * Custom spans for agent calls and other domain operations are exposed
 * via the `withSpan` helper.
 */
import { captureMessage } from "../lib/observability";

const OTEL_ENABLED =
  process.env.OTEL_ENABLED === "1" ||
  process.env.OTEL_ENABLED?.toLowerCase() === "true" ||
  !!process.env.OTEL_EXPORTER_OTLP_ENDPOINT;

const SERVICE_NAME = process.env.OTEL_SERVICE_NAME ?? "ventureguide-api";
const SERVICE_VERSION =
  process.env.OTEL_SERVICE_VERSION ?? process.env.npm_package_version ?? "0.0.0";

let sdkStarted = false;
// Track the running SDK instance so tests (and shutdown hooks) can
// trigger forceFlush / shutdown without traversing the global provider.
let sdkInstance: { forceFlush?: () => Promise<void>; shutdown: () => Promise<void> } | null = null;

export async function initTracing(): Promise<void> {
  if (!OTEL_ENABLED) return;
  if (sdkStarted) return;

  try {
    const { NodeSDK } = await import("@opentelemetry/sdk-node");
    const { OTLPTraceExporter } = await import(
      "@opentelemetry/exporter-trace-otlp-http"
    );
    const { getNodeAutoInstrumentations } = await import(
      "@opentelemetry/auto-instrumentations-node"
    );
    const { resourceFromAttributes } = await import("@opentelemetry/resources");
    const {
      ATTR_SERVICE_NAME,
      ATTR_SERVICE_VERSION,
    } = await import("@opentelemetry/semantic-conventions");

    const sdk = new NodeSDK({
      resource: resourceFromAttributes({
        [ATTR_SERVICE_NAME]: SERVICE_NAME,
        [ATTR_SERVICE_VERSION]: SERVICE_VERSION,
        "deployment.environment": process.env.NODE_ENV ?? "development",
      }),
      traceExporter: new OTLPTraceExporter({
        // Endpoint defaults to http://localhost:4318/v1/traces if unset.
        url: process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT,
      }),
      instrumentations: [
        getNodeAutoInstrumentations({
          // Quiet down the fs auto-instrumentation; it produces enormous
          // span volume for negligible value on a web API.
          "@opentelemetry/instrumentation-fs": { enabled: false },
        }),
      ],
    });

    sdk.start();
    sdkInstance = sdk;
    sdkStarted = true;

    const shutdown = async () => {
      try {
        await sdk.shutdown();
      } catch (err) {
        // Avoid throwing during shutdown — just log.
        captureMessage("warn", "otel", "OpenTelemetry shutdown failed", {
          error: err instanceof Error ? err.message : String(err),
        });
      }
    };
    process.on("SIGTERM", shutdown);
    process.on("SIGINT", shutdown);

    captureMessage("info", "otel", "OpenTelemetry tracing started", {
      service: SERVICE_NAME,
      version: SERVICE_VERSION,
      endpoint: process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT ?? "default",
    });
  } catch (err) {
    captureMessage("warn", "otel", "OpenTelemetry init failed; continuing without traces", {
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

/**
 * Wrap an async operation in a named span. No-op when tracing is disabled.
 *
 * @example
 *   const result = await withSpan("agent.naming", async (span) => {
 *     span?.setAttribute("agent.input.industry", input.industry);
 *     return await callAgent(input);
 *   });
 */
export async function withSpan<T>(
  name: string,
  fn: (span: Span | undefined) => Promise<T>,
  attributes?: Record<string, string | number | boolean>,
): Promise<T> {
  if (!sdkStarted) {
    return fn(undefined);
  }
  const api = await import("@opentelemetry/api");
  const tracer = api.trace.getTracer(SERVICE_NAME, SERVICE_VERSION);
  return tracer.startActiveSpan(name, async (span) => {
    if (attributes) {
      for (const [key, value] of Object.entries(attributes)) {
        span.setAttribute(key, value);
      }
    }
    try {
      const result = await fn(span);
      span.setStatus({ code: api.SpanStatusCode.OK });
      return result;
    } catch (err) {
      span.recordException(err as Error);
      span.setStatus({
        code: api.SpanStatusCode.ERROR,
        message: err instanceof Error ? err.message : String(err),
      });
      throw err;
    } finally {
      span.end();
    }
  });
}

/**
 * Minimal Span interface re-exported so callers don't need an
 * @opentelemetry/api dep just to type their fn arg.
 */
export interface Span {
  setAttribute(key: string, value: string | number | boolean): void;
  recordException(error: Error | string): void;
  addEvent(name: string, attributes?: Record<string, string | number | boolean>): void;
}

export function isTracingEnabled(): boolean {
  return sdkStarted;
}

/**
 * Force the BatchSpanProcessor to drain its queue immediately. Useful
 * during graceful shutdown and in tests that need to assert against
 * exported spans without waiting on the default 5s schedule.
 */
export async function flushTracing(): Promise<void> {
  if (!sdkInstance?.forceFlush) return;
  await sdkInstance.forceFlush();
}

/** Stop the SDK. Idempotent. Test-friendly. */
export async function shutdownTracing(): Promise<void> {
  if (!sdkInstance) return;
  await sdkInstance.shutdown();
  sdkInstance = null;
  sdkStarted = false;
}
