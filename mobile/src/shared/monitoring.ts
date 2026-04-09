import { Platform } from "react-native";
import { api } from "./api";

let monitoringInitialized = false;

type ErrorHandler = (error: unknown, isFatal?: boolean) => void;

declare global {
  var ErrorUtils:
    | {
        getGlobalHandler?: () => ErrorHandler;
        setGlobalHandler?: (handler: ErrorHandler) => void;
      }
    | undefined;
}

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
  if (monitoringInitialized || !global.ErrorUtils?.setGlobalHandler) {
    return;
  }

  monitoringInitialized = true;
  const originalHandler = global.ErrorUtils.getGlobalHandler?.();

  global.ErrorUtils.setGlobalHandler((error, isFatal) => {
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
