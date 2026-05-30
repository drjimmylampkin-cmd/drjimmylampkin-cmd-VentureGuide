import { beforeEach, describe, expect, it } from "vitest";
import {
  recordHttpRequest,
  renderPrometheusMetrics,
  resetHttpMetricsForTests,
} from "../server/lib/metrics";

describe("Prometheus metrics renderer", () => {
  beforeEach(() => {
    resetHttpMetricsForTests();
  });

  it("emits required HELP / TYPE headers", () => {
    const out = renderPrometheusMetrics();
    expect(out).toContain("# HELP ventureguide_process_uptime_seconds");
    expect(out).toContain("# TYPE ventureguide_process_uptime_seconds gauge");
    expect(out).toContain("# HELP ventureguide_http_requests_total");
    expect(out).toContain("# TYPE ventureguide_http_requests_total counter");
  });

  it("counts requests per (method, path, status)", () => {
    recordHttpRequest({
      method: "GET",
      path: "/api/health",
      status: 200,
      latencyMs: 12.5,
    });
    recordHttpRequest({
      method: "GET",
      path: "/api/health",
      status: 200,
      latencyMs: 7.5,
    });
    recordHttpRequest({
      method: "POST",
      path: "/api/conversations",
      status: 201,
      latencyMs: 250,
    });

    const out = renderPrometheusMetrics();
    expect(out).toContain(
      'ventureguide_http_requests_total{method="GET",path="/api/health",status="200"} 2',
    );
    expect(out).toContain(
      'ventureguide_http_requests_total{method="POST",path="/api/conversations",status="201"} 1',
    );
    expect(out).toContain(
      'ventureguide_http_request_latency_ms_sum{method="GET",path="/api/health",status="200"} 20.00',
    );
    expect(out).toContain(
      'ventureguide_http_request_latency_ms_avg{method="GET",path="/api/health",status="200"} 10.00',
    );
    expect(out).toContain(
      'ventureguide_http_request_latency_ms_max{method="GET",path="/api/health",status="200"} 12.50',
    );
  });

  it("escapes quotes and backslashes in label values", () => {
    recordHttpRequest({
      method: "GET",
      path: '/api/odd"path\\here',
      status: 404,
      latencyMs: 1,
    });
    const out = renderPrometheusMetrics();
    expect(out).toContain('path="/api/odd\\"path\\\\here"');
  });

  it("ends with a trailing newline (Prometheus parser requirement)", () => {
    const out = renderPrometheusMetrics();
    expect(out.endsWith("\n")).toBe(true);
  });
});
