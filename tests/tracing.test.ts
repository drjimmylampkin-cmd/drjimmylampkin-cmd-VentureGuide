import { describe, expect, it } from "vitest";
import { withSpan, isTracingEnabled } from "../server/observability/tracing";

describe("OpenTelemetry tracing", () => {
  it("is disabled when OTEL_ENABLED is not set", () => {
    // The test runner does not set OTEL_ENABLED, so the SDK should be a no-op.
    expect(isTracingEnabled()).toBe(false);
  });

  it("withSpan still executes the body when tracing is disabled", async () => {
    const result = await withSpan("test.noop", async (span) => {
      expect(span).toBeUndefined();
      return 42;
    });
    expect(result).toBe(42);
  });

  it("withSpan re-throws errors from the body", async () => {
    await expect(
      withSpan("test.error", async () => {
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");
  });
});
