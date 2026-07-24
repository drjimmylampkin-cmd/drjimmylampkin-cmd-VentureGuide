import { z } from "zod";
import { captureException } from "../lib/observability";

const modelResultSchema = z.object({
  model_version: z.string(),
  prediction: z.number(),
  label: z.string(),
  confidence: z.string(),
  explanations: z.array(z.string()),
});

const mlResponseSchema = z.object({
  ok: z.boolean(),
  request_id: z.string(),
  model_version: z.string(),
  prediction: z.number(),
  label: z.string(),
  confidence: z.string(),
  shadow: z.boolean(),
  explanations: z.array(z.string()),
  challenger: modelResultSchema.nullable().optional(),
  feature_schema_version: z.string().optional(),
  drift_warnings: z.array(z.string()).optional().default([]),
  latency_ms: z.number(),
});

export type MlPredictionResponse = z.infer<typeof mlResponseSchema>;

export interface MlPredictionUnavailable {
  ok: false;
  shadow: true;
  error: string;
  fallback: "ml_unavailable";
}

function configuration(): { baseUrl: string; token: string } | null {
  const baseUrl = process.env.ML_SERVICE_URL;
  const token = process.env.ML_SERVICE_TOKEN;
  return baseUrl && token ? { baseUrl: baseUrl.replace(/\/$/, ""), token } : null;
}

export async function predictWithMlService(
  input: Record<string, unknown>,
): Promise<MlPredictionResponse | MlPredictionUnavailable> {
  const config = configuration();
  if (!config) {
    return {
      ok: false,
      shadow: true,
      error: "ML service is not configured.",
      fallback: "ml_unavailable",
    };
  }

  try {
    const response = await fetch(`${config.baseUrl}/predict`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.token}`,
      },
      body: JSON.stringify({
        purpose: input.purpose ?? "funding_readiness",
        features: input.features ?? input,
        shadow: input.shadow !== false,
        request_id: input.request_id,
      }),
      signal: AbortSignal.timeout(
        Number(process.env.ML_SERVICE_TIMEOUT_MS ?? 10_000),
      ),
    });

    if (!response.ok) {
      throw new Error(`ML service returned HTTP ${response.status}`);
    }

    return mlResponseSchema.parse(await response.json());
  } catch (error) {
    captureException(error, "ml.predict.failed");
    return {
      ok: false,
      shadow: true,
      error: error instanceof Error ? error.message : String(error),
      fallback: "ml_unavailable",
    };
  }
}

export async function submitMlFeedback(input: {
  requestId: string;
  outcome: string;
  accepted?: boolean;
  reviewerId?: string;
  notes?: string;
}): Promise<{ ok: boolean; error?: string }> {
  const config = configuration();
  if (!config) return { ok: false, error: "ML service is not configured." };

  try {
    const response = await fetch(`${config.baseUrl}/feedback`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.token}`,
      },
      body: JSON.stringify({
        request_id: input.requestId,
        outcome: input.outcome,
        accepted: input.accepted,
        reviewer_id: input.reviewerId,
        notes: input.notes,
      }),
      signal: AbortSignal.timeout(
        Number(process.env.ML_SERVICE_TIMEOUT_MS ?? 10_000),
      ),
    });
    if (!response.ok) throw new Error(`ML feedback returned HTTP ${response.status}`);
    return { ok: true };
  } catch (error) {
    captureException(error, "ml.feedback.failed", { requestId: input.requestId });
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}
