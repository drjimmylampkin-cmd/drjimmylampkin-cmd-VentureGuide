import type { Request, Response, NextFunction } from "express";
import { recordHttpRequest } from "./lib/metrics";

type StatusBucket = "2xx" | "3xx" | "4xx" | "5xx";

interface MetricsState {
  startedAt: string;
  totalRequests: number;
  byStatusBucket: Record<StatusBucket, number>;
  avgLatencyMs: number;
}

const metrics: MetricsState = {
  startedAt: new Date().toISOString(),
  totalRequests: 0,
  byStatusBucket: {
    "2xx": 0,
    "3xx": 0,
    "4xx": 0,
    "5xx": 0,
  },
  avgLatencyMs: 0,
};

function getStatusBucket(status: number): StatusBucket {
  if (status >= 500) return "5xx";
  if (status >= 400) return "4xx";
  if (status >= 300) return "3xx";
  return "2xx";
}

export function observabilityMiddleware(req: Request, res: Response, next: NextFunction): void {
  const start = performance.now();

  res.on("finish", () => {
    const durationMs = performance.now() - start;
    const bucket = getStatusBucket(res.statusCode);

    metrics.totalRequests += 1;
    metrics.byStatusBucket[bucket] += 1;
    metrics.avgLatencyMs = ((metrics.avgLatencyMs * (metrics.totalRequests - 1)) + durationMs) / metrics.totalRequests;

    // Per-route Prometheus counters. Use req.route.path (the parameterised
    // template) when available so high-cardinality ids don't blow up the
    // metric label set.
    const route =
      typeof req.route?.path === "string"
        ? req.route.path
        : req.baseUrl
          ? `${req.baseUrl}${req.path}`
          : req.path;
    recordHttpRequest({
      method: req.method,
      path: route,
      status: res.statusCode,
      latencyMs: durationMs,
    });
  });

  next();
}

export function getMetricsSnapshot() {
  return {
    ...metrics,
    avgLatencyMs: Number(metrics.avgLatencyMs.toFixed(2)),
    uptimeSeconds: Math.floor(process.uptime()),
  };
}
