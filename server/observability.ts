import type { Request, Response, NextFunction } from "express";
import { recordHttpRequest } from "./lib/metrics";
import {
  parseTraceparent,
  startSpan,
  telemetrySnapshot,
  type TraceContext,
} from "./lib/telemetry";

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

declare global {
  namespace Express {
    interface Request {
      traceContext?: TraceContext;
    }
  }
}

function getStatusBucket(status: number): StatusBucket {
  if (status >= 500) return "5xx";
  if (status >= 400) return "4xx";
  if (status >= 300) return "3xx";
  return "2xx";
}

function routeTemplate(req: Request): string {
  if (typeof req.route?.path === "string") return req.route.path;
  return req.baseUrl ? `${req.baseUrl}${req.path}` : req.path;
}

export function observabilityMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const start = performance.now();
  const parent = parseTraceparent(req.get("traceparent"));
  const span = startSpan({
    name: `${req.method} ${req.path}`,
    kind: "server",
    parent,
    attributes: {
      "http.request.method": req.method,
      "url.path": req.path,
      "url.scheme": req.protocol,
      "server.address": req.hostname,
      "user_agent.original": req.get("user-agent") ?? "",
      "ventureguide.request_id":
        (req as Request & { requestId?: string }).requestId ?? "",
      "ventureguide.release_sha": process.env.RELEASE_SHA ?? "development",
    },
  });
  req.traceContext = span.context;
  res.setHeader("traceparent", span.traceparent);
  res.setHeader("X-Trace-Id", span.context.traceId);

  res.on("finish", () => {
    const durationMs = performance.now() - start;
    const bucket = getStatusBucket(res.statusCode);
    const route = routeTemplate(req);

    metrics.totalRequests += 1;
    metrics.byStatusBucket[bucket] += 1;
    metrics.avgLatencyMs =
      (metrics.avgLatencyMs * (metrics.totalRequests - 1) + durationMs) /
      metrics.totalRequests;

    recordHttpRequest({
      method: req.method,
      path: route,
      status: res.statusCode,
      latencyMs: durationMs,
    });

    span.end(res.statusCode >= 500 ? "error" : "ok", {
      "http.route": route,
      "http.response.status_code": res.statusCode,
      "http.server.request.duration_ms": Number(durationMs.toFixed(3)),
      "enduser.id": req.session?.userId ?? "",
      "ventureguide.organization_id":
        typeof req.headers["x-organization-id"] === "string"
          ? req.headers["x-organization-id"]
          : "",
    });
  });

  next();
}

export function getMetricsSnapshot() {
  return {
    ...metrics,
    avgLatencyMs: Number(metrics.avgLatencyMs.toFixed(2)),
    uptimeSeconds: Math.floor(process.uptime()),
    telemetry: telemetrySnapshot(),
  };
}
