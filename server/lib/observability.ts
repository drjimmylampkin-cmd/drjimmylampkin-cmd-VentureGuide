import { runtimeEnv } from "../env";
import { eventBus } from "./event-bus";

export type ObservabilityLevel = "info" | "warn" | "error";

interface ObservabilityEvent {
  level: ObservabilityLevel;
  source: string;
  message: string;
  timestamp: string;
  stack?: string;
  details?: Record<string, unknown>;
}

function writeLog(event: ObservabilityEvent): void {
  const line = JSON.stringify(event);

  if (event.level === "error") {
    console.error(line);
    return;
  }

  if (event.level === "warn") {
    console.warn(line);
    return;
  }

  console.log(line);
}

async function postToWebhook(event: ObservabilityEvent): Promise<void> {
  if (!runtimeEnv.OBSERVABILITY_WEBHOOK_URL) return;

  try {
    await fetch(runtimeEnv.OBSERVABILITY_WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(event),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn(
      `[observability] Failed to deliver event to webhook: ${message}`,
    );
  }
}

export function captureMessage(
  level: ObservabilityLevel,
  source: string,
  message: string,
  details?: Record<string, unknown>,
): void {
  const event: ObservabilityEvent = {
    level,
    source,
    message,
    details,
    timestamp: new Date().toISOString(),
  };

  writeLog(event);
  void postToWebhook(event);
}

export function captureException(
  error: unknown,
  source: string,
  details?: Record<string, unknown>,
): void {
  const normalized =
    error instanceof Error
      ? error
      : new Error(typeof error === "string" ? error : "Unknown error");

  const event: ObservabilityEvent = {
    level: "error",
    source,
    message: normalized.message,
    stack: normalized.stack,
    details,
    timestamp: new Date().toISOString(),
  };

  eventBus.emit("app.error", {
    source,
    message: normalized.message,
    requestId:
      typeof details?.requestId === "string" ? details.requestId : undefined,
    status: typeof details?.status === "number" ? details.status : undefined,
  });

  writeLog(event);
  void postToWebhook(event);
}

export async function captureClientError(
  payload: Record<string, unknown>,
): Promise<void> {
  const message = String(payload.message ?? "Client error");
  const event: ObservabilityEvent = {
    level: "error",
    source: "client",
    message,
    details: payload,
    timestamp: new Date().toISOString(),
  };

  eventBus.emit("client.error", {
    message,
    url: typeof payload.url === "string" ? payload.url : undefined,
    userAgent:
      typeof payload.userAgent === "string" ? payload.userAgent : undefined,
    kind: typeof payload.kind === "string" ? payload.kind : undefined,
  });

  writeLog(event);
  await postToWebhook(event);
}
