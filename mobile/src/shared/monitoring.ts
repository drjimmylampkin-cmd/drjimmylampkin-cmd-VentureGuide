import { Platform } from "react-native";
import { api } from "./api";

let monitoringInitialized = false;

type ErrorHandler = (error: unknown, isFatal?: boolean) => void;

const globalErrorUtils:
  | {
      getGlobalHandler?: () => ErrorHandler;
      setGlobalHandler?: (handler: ErrorHandler) => void;
    }
  | undefined = typeof ErrorUtils === "undefined" ? undefined : ErrorUtils;

function normalizeError(error: unknown): { message: string; stack?: string } {
  if (error instanceof Error) {
    return {
      message: error.message,
      stack: error.stack,
    };
  }

  return {
    message: typeof error === "string" ? error : "Unknown mobile error",
  };
}

export function initializeMobileMonitoring(): void {
  if (monitoringInitialized || !globalErrorUtils?.setGlobalHandler) {
    return;
  }

  monitoringInitialized = true;
  const originalHandler = globalErrorUtils.getGlobalHandler?.();

  globalErrorUtils.setGlobalHandler((error: unknown, isFatal?: boolean) => {
    const normalized = normalizeError(error);

    void api
      .post("/api/observability/client-error", {
        kind: isFatal ? "mobile-fatal" : "mobile-error",
        message: normalized.message,
        stack: normalized.stack,
        url: `mobile://${Platform.OS}`,
        userAgent: `${Platform.OS}-${Platform.Version}`,
        timestamp: new Date().toISOString(),
      })
      .catch(() => {
        // Ignore monitoring transport errors so the original error still surfaces.
      });

    originalHandler?.(error, isFatal);
  });
}
