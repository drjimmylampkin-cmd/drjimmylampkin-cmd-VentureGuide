import { z } from "zod";
import { captureException } from "../lib/observability";

const modelResultSchema = z.object({
  model_version: z.string(),
  artifact_sha256: z.string(),
  prediction: z.number(),
  label: z.string(),
  confidence: z.string(),
  explanations: z.array(z.string()),
  advisory_only: z.boolean(),
});

const mlResponseSchema = z.object({
  ok: z.boolean(),
  request_id: z.string(),
  model_version: z.string(),
  artifact_sha256: z.string(),
  prediction: z.number(),
  label: z.string(),
  confidence: z.string(),
  shadow: z.boolean(),
  advisory_only: z.boolean(),
  explanations: z.array(z.string()),
  challenger: modelResultSchema.nullable().optional(),
  feature_schema_version: z.string(),
  transform_version: z.string(),
  drift_warnings: z.array(z.string()).default([]),
  latency_ms: z.number(),
});

export type MlPredictionResponse = z.infer<typeof mlResponseSchema>;

export interface MlPredictionUnavailable {
  ok: false;
  shadow: true;
  advisory_only: true;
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
      advisory_only: true,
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
        subject_user_id: input.subject_user_id,
        organization_id: input.organization_id,
        context: input.context ?? {},
      }),
      signal: AbortSignal.timeout(
        Number(process.env.ML_SERVICE_TIMEOUT_MS ?? 10_000),
      ),
    });

    if (!response.ok) {
      const message = await response.text().catch(() => "");
      throw new Error(
        `ML service returned HTTP ${response.status}${message ? `: ${message.slice(0, 500)}` : ""}`,
      );
    }

    const parsed = mlResponseSchema.parse(await response.json());
    if (!parsed.advisory_only) {
      throw new Error("ML service returned a non-advisory result, which is prohibited");
    }
    return parsed;
  } catch (error) {
    captureException(error, "ml.predict.failed");
    return {
      ok: false,
      shadow: true,
      advisory_only: true,
      error: error instanceof Error ? error.message : String(error),
      fallback: "ml_unavailable",
    };
  }
}

export async function submitMlFeedback(input: {
  requestId: string;
  outcome: string;
  accepted?: boolean;
  reviewerUserId?: string;
  notes?: string;
  metadata?: Record<string, unknown>;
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
        reviewer_user_id: input.reviewerUserId,
        notes: input.notes,
        metadata: input.metadata ?? {},
      }),
      signal: AbortSignal.timeout(
        Number(process.env.ML_SERVICE_TIMEOUT_MS ?? 10_000),
      ),
    });
    if (!response.ok) {
      const message = await response.text().catch(() => "");
      throw new Error(
        `ML feedback returned HTTP ${response.status}${message ? `: ${message.slice(0, 500)}` : ""}`,
      );
    }
    return { ok: true };
  } catch (error) {
    captureException(error, "ml.feedback.failed", { requestId: input.requestId });
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}
