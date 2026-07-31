import { describe, expect, it, beforeEach, afterEach, vi } from "vitest";
import { predictWithMlService } from "../server/services/ml-predictor-client";

describe("ml predictor client", () => {
  const prevUrl = process.env.ML_SERVICE_URL;
  const prevToken = process.env.ML_SERVICE_TOKEN;

  beforeEach(() => {
    delete process.env.ML_SERVICE_URL;
    delete process.env.ML_SERVICE_TOKEN;
  });

  afterEach(() => {
    if (prevUrl !== undefined) process.env.ML_SERVICE_URL = prevUrl;
    else delete process.env.ML_SERVICE_URL;
    if (prevToken !== undefined) process.env.ML_SERVICE_TOKEN = prevToken;
    else delete process.env.ML_SERVICE_TOKEN;
    vi.restoreAllMocks();
  });

  it("returns ml_unavailable fallback when not configured", async () => {
    const result = await predictWithMlService({});
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.fallback).toBe("ml_unavailable");
      expect(result.shadow).toBe(true);
    }
  });

  it("calls the configured ML service with Authorization header", async () => {
    process.env.ML_SERVICE_URL = "https://ml.example.com";
    process.env.ML_SERVICE_TOKEN = "token-123";

    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          ok: true,
          request_id: "req-1",
          model_version: "test-v1",
          artifact_sha256: "a".repeat(64),
          prediction: 0.75,
          label: "strong",
          confidence: "medium",
          shadow: false,
          advisory_only: true,
          explanations: ["test"],
          feature_schema_version: "1",
          transform_version: "1",
          drift_warnings: [],
          latency_ms: 5,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const result = await predictWithMlService({
      purpose: "funding_readiness",
      features: { monthlyRevenue: 20000 },
      shadow: false,
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.label).toBe("strong");
      expect(result.model_version).toBe("test-v1");
    }
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const call = fetchMock.mock.calls[0];
    expect(String(call[0])).toBe("https://ml.example.com/predict");
    const init = call[1] as RequestInit;
    expect(init.method).toBe("POST");
    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer token-123");
  });

  it("returns fallback when ML service returns non-2xx", async () => {
    process.env.ML_SERVICE_URL = "https://ml.example.com";
    process.env.ML_SERVICE_TOKEN = "token-123";

    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("oops", { status: 503 }),
    );

    const result = await predictWithMlService({});
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.fallback).toBe("ml_unavailable");
    }
  });
});
