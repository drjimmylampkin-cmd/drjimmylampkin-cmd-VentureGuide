import { EventEmitter } from "events";
import { eventBus } from "../lib/event-bus";
import { runtimeEnv } from "../env";
import { log } from "../index";

interface CheckResult {
  endpoint: string;
  status: "healthy" | "degraded" | "down";
  latencyMs: number;
  statusCode?: number;
  error?: string;
  checkedAt: string;
}

interface AgentState {
  consecutiveFailures: number;
  lastStatus: "healthy" | "degraded" | "down";
  lastCheckedAt: string | null;
}

const ENDPOINTS = [
  { name: "liveness", path: "/api/health" },
  { name: "readiness", path: "/api/ready" },
];

const POLL_INTERVAL_MS = 30_000;
const FAILURE_THRESHOLD = 3;

class SelfHealingAgent extends EventEmitter {
  private intervalId: ReturnType<typeof setInterval> | null = null;
  private state: Map<string, AgentState> = new Map();
  private baseUrl: string;

  constructor() {
    super();
    this.baseUrl = `http://localhost:${runtimeEnv.PORT}`;
    for (const ep of ENDPOINTS) {
      this.state.set(ep.path, {
        consecutiveFailures: 0,
        lastStatus: "healthy",
        lastCheckedAt: null,
      });
    }
  }

  private async checkEndpoint(path: string): Promise<CheckResult> {
    const url = `${this.baseUrl}${path}`;
    const start = Date.now();
    const checkedAt = new Date().toISOString();

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5_000);

      const res = await fetch(url, {
        signal: controller.signal,
        headers: { "X-Request-Id": "self-healing-agent" },
      });
      clearTimeout(timeout);

      const latencyMs = Date.now() - start;
      const status = res.ok ? "healthy" : "degraded";

      return { endpoint: path, status, latencyMs, statusCode: res.status, checkedAt };
    } catch (err) {
      return {
        endpoint: path,
        status: "down",
        latencyMs: Date.now() - start,
        error: err instanceof Error ? err.message : String(err),
        checkedAt,
      };
    }
  }

  private handleResult(result: CheckResult): void {
    const state = this.state.get(result.endpoint)!;
    state.lastCheckedAt = result.checkedAt;

    if (result.status === "healthy") {
      if (state.lastStatus !== "healthy" && state.consecutiveFailures > 0) {
        log(`[self-healing] ${result.endpoint} recovered after ${state.consecutiveFailures} failure(s)`, "agent");
        eventBus.emit("agent.refresh", { source: "self-healing", endpoint: result.endpoint, recovered: true });
      }
      state.consecutiveFailures = 0;
      state.lastStatus = "healthy";
      return;
    }

    state.consecutiveFailures++;
    state.lastStatus = result.status;

    log(
      `[self-healing] ${result.endpoint} is ${result.status} ` +
        `(failures: ${state.consecutiveFailures}, latency: ${result.latencyMs}ms` +
        (result.error ? `, error: ${result.error}` : "") +
        `)`,
      "agent"
    );

    this.emit("degraded", result);

    if (state.consecutiveFailures >= FAILURE_THRESHOLD) {
      log(
        `[self-healing] ${result.endpoint} crossed failure threshold (${FAILURE_THRESHOLD}). ` +
          `Emitting alert.`,
        "agent"
      );
      this.emit("alert", { ...result, consecutiveFailures: state.consecutiveFailures });
      eventBus.emit("agent.refresh", {
        source: "self-healing",
        endpoint: result.endpoint,
        alert: true,
        consecutiveFailures: state.consecutiveFailures,
      });
    }
  }

  private async runChecks(): Promise<void> {
    const results = await Promise.all(ENDPOINTS.map(ep => this.checkEndpoint(ep.path)));
    for (const result of results) {
      this.handleResult(result);
    }
  }

  start(): void {
    if (this.intervalId) return;
    log("[self-healing] agent started", "agent");
    // Run an initial check after a short delay to let the server fully initialise
    setTimeout(() => this.runChecks(), 5_000);
    this.intervalId = setInterval(() => this.runChecks(), POLL_INTERVAL_MS);
  }

  stop(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
      log("[self-healing] agent stopped", "agent");
    }
  }

  getState(): Record<string, AgentState> {
    return Object.fromEntries(this.state.entries());
  }
}

export const selfHealingAgent = new SelfHealingAgent();
