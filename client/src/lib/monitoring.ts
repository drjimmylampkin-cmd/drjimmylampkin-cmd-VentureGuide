let monitoringInitialized = false;

interface ClientErrorPayload {
  message: string;
  stack?: string;
  url: string;
  userAgent: string;
  kind: "error" | "unhandledrejection";
}

function sendClientError(payload: ClientErrorPayload): void {
  void fetch("/api/observability/client-error", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...payload,
      timestamp: new Date().toISOString(),
    }),
    keepalive: true,
  }).catch(() => {
    // Avoid cascading failures from the monitoring path.
  });
}

export function setupClientMonitoring(): void {
  if (monitoringInitialized || typeof window === "undefined") {
    return;
  }

  monitoringInitialized = true;

  window.addEventListener("error", (event) => {
    sendClientError({
      kind: "error",
      message: event.message || "Unhandled client error",
      stack: event.error instanceof Error ? event.error.stack : undefined,
      url: window.location.href,
      userAgent: window.navigator.userAgent,
    });
  });

  window.addEventListener("unhandledrejection", (event) => {
    const reason = event.reason;
    const error =
      reason instanceof Error
        ? reason
        : new Error(
            typeof reason === "string" ? reason : "Unhandled promise rejection",
          );

    sendClientError({
      kind: "unhandledrejection",
      message: error.message,
      stack: error.stack,
      url: window.location.href,
      userAgent: window.navigator.userAgent,
    });
  });
}
