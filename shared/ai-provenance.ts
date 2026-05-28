import { z } from "zod";

export const aiCitationSchema = z.object({
  label: z.string(),
  url: z.string().url().optional(),
  sourceId: z.string().optional(),
});

export const aiProvenanceSchema = z.object({
  aiMode: z.enum(["live", "disabled", "degraded"]),
  provider: z.string().optional(),
  model: z.string().optional(),
  generatedAt: z.string(),
  confidence: z.enum(["low", "medium", "high"]),
  warnings: z.array(z.string()).default([]),
  citations: z.array(aiCitationSchema).default([]),
});

export type AiCitation = z.infer<typeof aiCitationSchema>;
export type AiProvenance = z.infer<typeof aiProvenanceSchema>;

export function disabledAiProvenance(reason: string): AiProvenance {
  return {
    aiMode: "disabled",
    generatedAt: new Date().toISOString(),
    confidence: "low",
    warnings: [reason],
    citations: [],
  };
}

export function degradedAiProvenance(input: {
  provider?: string;
  model?: string;
  reason: string;
}): AiProvenance {
  return {
    aiMode: "degraded",
    provider: input.provider,
    model: input.model,
    generatedAt: new Date().toISOString(),
    confidence: "low",
    warnings: [input.reason],
    citations: [],
  };
}

export function liveAiProvenance(input: {
  provider: string;
  model: string;
  confidence?: "low" | "medium" | "high";
  warnings?: string[];
  citations?: AiCitation[];
}): AiProvenance {
  return {
    aiMode: "live",
    provider: input.provider,
    model: input.model,
    generatedAt: new Date().toISOString(),
    confidence: input.confidence ?? "medium",
    warnings: input.warnings ?? [],
    citations: input.citations ?? [],
  };
}
