import { z } from "zod";
import { captureException } from "../lib/observability";

const mlResponseSchema = z.object({
  ok: z.boolean(),
  model_version: z.string(),
  prediction: z.number(),
  label: z.string(),
  confidence: z.string(),
  shadow: z.boolean(),
  explanations: z.array(z.string()),
  latency_ms: z.number(),
});

export type MlPredictionResponse = z.infer<typeof mlResponseSchema>;

export interface MlPredictionUnavailable {
  ok: false;
  shadow: true;
  error: string;
  fallback: "ml_unavailable";
}

export async function predictWithMlService(
  input: Record<string, unknown>,
): Promise<MlPredictionResponse | MlPredictionUnavailable> {
  const baseUrl = process.env.ML_SERVICE_URL;
  const token = process.env.ML_SERVICE_TOKEN;

  if (!baseUrl || !token) {
    return {
      ok: false,
      shadow: true,
      error: "ML service is not configured.",
      fallback: "ml_unavailable",
    };
  }

  try {
    const response = await fetch(`${baseUrl.replace(/\/$/, "")}/predict`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        purpose: input.purpose ?? "funding_readiness",
        features: input.features ?? input,
        shadow: input.shadow !== false,
      }),
    });

    if (!response.ok) {
      throw new Error(`ML service returned HTTP ${response.status}`);
    }

    const json = await response.json();
    return mlResponseSchema.parse(json);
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
