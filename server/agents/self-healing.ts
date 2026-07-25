import { EventEmitter } from "node:events";
import { eventBus } from "../lib/event-bus";
import { runtimeEnv } from "../env";

interface CheckResult {
  endpoint: string;
  status: "healthy" | "degraded" | "down";
  latencyMs: number;
  statusCode?: number;
  error?: string;
  checkedAt: string;
}

interface MonitorState {
  consecutiveFailures: number;
  lastStatus: CheckResult["status"];
  lastCheckedAt: string | null;
}

const ENDPOINTS = ["/api/health", "/api/ready"] as const;
const POLL_INTERVAL_MS = 30_000;
const FAILURE_THRESHOLD = 3;

/**
 * Development-only local health monitor.
 *
 * Production process recovery is intentionally owned by Kubernetes probes,
 * workload controllers, external uptime monitoring, SLO alerts, and the
 * deployment rollback path. This monitor never changes code, infrastructure,
 * permissions, billing, compliance state, or provider data.
 */
class LocalHealthMonitor extends EventEmitter {
  private intervalId: ReturnType<typeof setInterval> | null = null;
  private initialTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly state = new Map<string, MonitorState>();
  private readonly baseUrl = `http://127.0.0.1:${runtimeEnv.PORT}`;

  constructor() {
    super();
    for (const endpoint of ENDPOINTS) {
      this.state.set(endpoint, {
        consecutiveFailures: 0,
        lastStatus: "healthy",
        lastCheckedAt: null,
      });
    }
  }

  private async check(endpoint: string): Promise<CheckResult> {
    const started = performance.now();
    const checkedAt = new Date().toISOString();
    try {
      const response = await fetch(`${this.baseUrl}${endpoint}`, {
        headers: { "X-Request-Id": "local-health-monitor" },
        signal: AbortSignal.timeout(5_000),
      });
      return {
        endpoint,
        status: response.ok ? "healthy" : "degraded",
        statusCode: response.status,
        latencyMs: Math.round(performance.now() - started),
        checkedAt,
      };
    } catch (error) {
      return {
        endpoint,
        status: "down",
        error: error instanceof Error ? error.message : String(error),
        latencyMs: Math.round(performance.now() - started),
        checkedAt,
      };
    }
  }

  private record(result: CheckResult): void {
    const current = this.state.get(result.endpoint);
    if (!current) return;
    current.lastCheckedAt = result.checkedAt;
    current.lastStatus = result.status;
    current.consecutiveFailures =
      result.status === "healthy" ? 0 : current.consecutiveFailures + 1;

    if (current.consecutiveFailures >= FAILURE_THRESHOLD) {
      this.emit("alert", { ...result, consecutiveFailures: current.consecutiveFailures });
      eventBus.emit("monitor.localHealthAlert", {
        endpoint: result.endpoint,
        status: result.status,
        consecutiveFailures: current.consecutiveFailures,
      });
    }
  }

  private async run(): Promise<void> {
    const results = await Promise.all(ENDPOINTS.map((endpoint) => this.check(endpoint)));
    for (const result of results) this.record(result);
  }

  start(): void {
    if (runtimeEnv.NODE_ENV === "production" || this.intervalId) return;
    this.initialTimer = setTimeout(() => void this.run(), 5_000);
    this.initialTimer.unref();
    this.intervalId = setInterval(() => void this.run(), POLL_INTERVAL_MS);
    this.intervalId.unref();
  }

  stop(): void {
    if (this.initialTimer) clearTimeout(this.initialTimer);
    if (this.intervalId) clearInterval(this.intervalId);
    this.initialTimer = null;
    this.intervalId = null;
  }

  getState(): Record<string, MonitorState> {
    return Object.fromEntries(this.state.entries());
  }
}

export const localHealthMonitor = new LocalHealthMonitor();

// Compatibility export for existing startup imports. The implementation is a
// development-only monitor and performs no autonomous remediation.
export const selfHealingAgent = localHealthMonitor;
