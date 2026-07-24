import { createServer, type Server } from "http";

export interface WorkerSnapshot {
  worker: string;
  instanceId: string;
  status: "starting" | "ready" | "degraded" | "stopping";
  startedAt: string;
  uptimeSeconds: number;
  lastCycleAt: string | null;
  lastSuccessAt: string | null;
  lastErrorAt: string | null;
  lastError: string | null;
  processedTotal: number;
  failedTotal: number;
  activeJobs: number;
  details?: Record<string, unknown>;
}

export interface WorkerMonitorOptions {
  worker: string;
  port: number;
  instanceId?: string;
  readiness?: () => Promise<Record<string, unknown>>;
}

function escapeLabel(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n");
}

export class WorkerMonitor {
  private readonly startedAt = new Date();
  private readonly instanceId: string;
  private server: Server | null = null;
  private state: WorkerSnapshot["status"] = "starting";
  private lastCycleAt: Date | null = null;
  private lastSuccessAt: Date | null = null;
  private lastErrorAt: Date | null = null;
  private lastError: string | null = null;
  private processedTotal = 0;
  private failedTotal = 0;
  private activeJobs = 0;
  private details: Record<string, unknown> = {};

  constructor(private readonly options: WorkerMonitorOptions) {
    this.instanceId =
      options.instanceId ??
      process.env.HOSTNAME ??
      `${options.worker}-${process.pid}`;
  }

  markReady(): void {
    this.state = "ready";
  }

  markStopping(): void {
    this.state = "stopping";
  }

  markCycleStart(activeJobs = 0): void {
    this.lastCycleAt = new Date();
    this.activeJobs = activeJobs;
  }

  markSuccess(processed = 0, details?: Record<string, unknown>): void {
    this.lastSuccessAt = new Date();
    this.lastError = null;
    this.processedTotal += Math.max(0, processed);
    this.activeJobs = 0;
    this.state = "ready";
    if (details) this.details = details;
  }

  markError(error: unknown, details?: Record<string, unknown>): void {
    this.lastErrorAt = new Date();
    this.lastError = error instanceof Error ? error.message : String(error);
    this.failedTotal += 1;
    this.activeJobs = 0;
    this.state = "degraded";
    if (details) this.details = details;
  }

  snapshot(extra?: Record<string, unknown>): WorkerSnapshot {
    return {
      worker: this.options.worker,
      instanceId: this.instanceId,
      status: this.state,
      startedAt: this.startedAt.toISOString(),
      uptimeSeconds: Math.floor((Date.now() - this.startedAt.getTime()) / 1_000),
      lastCycleAt: this.lastCycleAt?.toISOString() ?? null,
      lastSuccessAt: this.lastSuccessAt?.toISOString() ?? null,
      lastErrorAt: this.lastErrorAt?.toISOString() ?? null,
      lastError: this.lastError,
      processedTotal: this.processedTotal,
      failedTotal: this.failedTotal,
      activeJobs: this.activeJobs,
      details: { ...this.details, ...(extra ?? {}) },
    };
  }

  private renderMetrics(snapshot: WorkerSnapshot): string {
    const labels = `worker="${escapeLabel(snapshot.worker)}",instance="${escapeLabel(snapshot.instanceId)}"`;
    const ready = snapshot.status === "ready" ? 1 : 0;
    const degraded = snapshot.status === "degraded" ? 1 : 0;
    return [
      "# HELP ventureguide_worker_ready Whether the worker is ready.",
      "# TYPE ventureguide_worker_ready gauge",
      `ventureguide_worker_ready{${labels}} ${ready}`,
      "# HELP ventureguide_worker_degraded Whether the worker is degraded.",
      "# TYPE ventureguide_worker_degraded gauge",
      `ventureguide_worker_degraded{${labels}} ${degraded}`,
      "# HELP ventureguide_worker_processed_total Jobs or cycles processed.",
      "# TYPE ventureguide_worker_processed_total counter",
      `ventureguide_worker_processed_total{${labels}} ${snapshot.processedTotal}`,
      "# HELP ventureguide_worker_failures_total Worker failures.",
      "# TYPE ventureguide_worker_failures_total counter",
      `ventureguide_worker_failures_total{${labels}} ${snapshot.failedTotal}`,
      "# HELP ventureguide_worker_active_jobs Active jobs.",
      "# TYPE ventureguide_worker_active_jobs gauge",
      `ventureguide_worker_active_jobs{${labels}} ${snapshot.activeJobs}`,
      "# HELP ventureguide_worker_uptime_seconds Worker uptime.",
      "# TYPE ventureguide_worker_uptime_seconds gauge",
      `ventureguide_worker_uptime_seconds{${labels}} ${snapshot.uptimeSeconds}`,
      "",
    ].join("\n");
  }

  async start(): Promise<void> {
    if (this.server) return;

    this.server = createServer(async (req, res) => {
      const path = req.url?.split("?")[0] ?? "/";
      if (path === "/metrics") {
        res.writeHead(200, { "content-type": "text/plain; version=0.0.4; charset=utf-8" });
        res.end(this.renderMetrics(this.snapshot()));
        return;
      }

      if (path !== "/health" && path !== "/ready") {
        res.writeHead(404, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: "Not found" }));
        return;
      }

      let extra: Record<string, unknown> = {};
      let readinessError: string | null = null;
      if (path === "/ready" && this.options.readiness) {
        try {
          extra = await this.options.readiness();
        } catch (error) {
          readinessError = error instanceof Error ? error.message : String(error);
        }
      }

      const snapshot = this.snapshot(extra);
      const healthy =
        path === "/health"
          ? snapshot.status !== "stopping"
          : snapshot.status === "ready" && !readinessError;
      res.writeHead(healthy ? 200 : 503, { "content-type": "application/json" });
      res.end(JSON.stringify({ ...snapshot, readinessError }));
    });

    await new Promise<void>((resolve, reject) => {
      this.server?.once("error", reject);
      this.server?.listen(this.options.port, "0.0.0.0", () => resolve());
    });
  }

  async stop(): Promise<void> {
    if (!this.server) return;
    const server = this.server;
    this.server = null;
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}
