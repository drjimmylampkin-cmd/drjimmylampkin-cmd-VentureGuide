/**
 * End-to-end OpenTelemetry export verification.
 *
 * Boots an in-process HTTP collector that speaks OTLP/HTTP, points the
 * server tracing SDK at it via env vars, fires a span via `withSpan`,
 * flushes the BatchSpanProcessor, then asserts the collector received
 * the span. This is the test the prior PR was missing — the no-op
 * fallback test only proved the helper compiles.
 *
 * Set OTEL_E2E=skip to skip (useful for restricted CI sandboxes).
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";

const SHOULD_SKIP = process.env.OTEL_E2E === "skip";

interface CapturedExport {
  resourceSpans: Array<{
    resource?: { attributes?: Array<{ key: string; value: unknown }> };
    scopeSpans?: Array<{
      spans?: Array<{
        name: string;
        attributes?: Array<{ key: string; value: unknown }>;
      }>;
    }>;
  }>;
}

const received: CapturedExport[] = [];
let collector: Server;
let port: number;

beforeAll(async () => {
  if (SHOULD_SKIP) return;

  collector = createServer((req, res) => {
    if (req.method === "POST" && req.url === "/v1/traces") {
      let body = "";
      req.on("data", (chunk) => (body += chunk));
      req.on("end", () => {
        try {
          received.push(JSON.parse(body));
        } catch {
          // Ignore malformed payloads — we only assert successful ones.
        }
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end("{}");
      });
      return;
    }
    res.writeHead(404);
    res.end();
  });

  await new Promise<void>((resolve) => {
    collector.listen(0, "127.0.0.1", () => {
      port = (collector.address() as AddressInfo).port;
      resolve();
    });
  });

  process.env.OTEL_ENABLED = "1";
  process.env.OTEL_SERVICE_NAME = "ventureguide-api-test";
  process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT = `http://127.0.0.1:${port}/v1/traces`;
  // Always sample so the assertions don't flake.
  process.env.OTEL_TRACES_SAMPLER = "always_on";
  // Tighten the BatchSpanProcessor schedule so flush is near-immediate.
  process.env.OTEL_BSP_SCHEDULE_DELAY = "10";
});

afterAll(async () => {
  if (SHOULD_SKIP) return;
  // Best-effort SDK shutdown.
  try {
    const { shutdownTracing } = await import(
      "../server/observability/tracing"
    );
    await shutdownTracing();
  } catch {
    // ignore — test cleanup
  }
  await new Promise<void>((resolve) => collector.close(() => resolve()));
});

describe.skipIf(SHOULD_SKIP)("OpenTelemetry export", () => {
  it("exports a span via OTLP/HTTP to the configured endpoint", async () => {
    const { initTracing, withSpan, flushTracing } = await import(
      "../server/observability/tracing"
    );

    await initTracing();

    await withSpan("test.export-roundtrip", async (span) => {
      span?.setAttribute("test.case", "smoke");
    });

    // Force the batch processor to drain.
    await flushTracing();

    // Poll for the export to arrive at the collector.
    const deadline = Date.now() + 5000;
    while (received.length === 0 && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 50));
    }

    expect(received.length).toBeGreaterThan(0);
    const payload = received[0];
    const span = payload.resourceSpans[0]?.scopeSpans?.[0]?.spans?.[0];
    expect(span?.name).toBe("test.export-roundtrip");
    const attrEntries =
      span?.attributes?.map((a) => {
        const v = a.value as { stringValue?: string } | string;
        return [a.key, typeof v === "string" ? v : v.stringValue ?? v] as const;
      }) ?? [];
    const attrMap = Object.fromEntries(attrEntries);
    expect(attrMap["test.case"]).toBeDefined();
  }, 15000);
});
