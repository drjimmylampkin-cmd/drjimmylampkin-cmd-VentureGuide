import { describe, expect, it } from "vitest";
import {
  aiProvenanceSchema,
  degradedAiProvenance,
  disabledAiProvenance,
  liveAiProvenance,
} from "../shared/ai-provenance";

describe("ai provenance", () => {
  it("produces a disabled provenance object that validates", () => {
    const provenance = disabledAiProvenance("OPENAI_API_KEY not configured");
    expect(provenance.aiMode).toBe("disabled");
    expect(provenance.warnings.length).toBeGreaterThan(0);
    expect(provenance.citations).toEqual([]);
    expect(() => aiProvenanceSchema.parse(provenance)).not.toThrow();
  });

  it("produces a degraded provenance object with the reason recorded", () => {
    const provenance = degradedAiProvenance({
      provider: "openai",
      model: "gpt-4o-mini",
      reason: "provider returned no content",
    });
    expect(provenance.aiMode).toBe("degraded");
    expect(provenance.warnings[0]).toContain("no content");
    expect(provenance.confidence).toBe("low");
    expect(() => aiProvenanceSchema.parse(provenance)).not.toThrow();
  });

  it("produces a live provenance object with default warnings", () => {
    const provenance = liveAiProvenance({
      provider: "openai",
      model: "gpt-4o-mini",
    });
    expect(provenance.aiMode).toBe("live");
    expect(provenance.provider).toBe("openai");
    expect(provenance.model).toBe("gpt-4o-mini");
    expect(() => aiProvenanceSchema.parse(provenance)).not.toThrow();
  });

  it("rejects an unrecognized aiMode", () => {
    const result = aiProvenanceSchema.safeParse({
      aiMode: "off",
      generatedAt: new Date().toISOString(),
      confidence: "low",
      warnings: [],
      citations: [],
    });
    expect(result.success).toBe(false);
  });
});
