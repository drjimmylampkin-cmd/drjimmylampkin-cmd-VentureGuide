import { describe, expect, it } from "vitest";
import {
  aiProvenanceSchema,
  degradedAiProvenance,
  disabledAiProvenance,
  liveAiProvenance,
} from "../shared/ai-provenance";

describe("ai provenance", () => {
  it("produces a disabled provenance object that validates", () => {
    const provenance = disabledAiProvenance(
      "chat",
      "OPENAI_API_KEY not configured",
    );
    expect(provenance.aiMode).toBe("disabled");
    expect(provenance.purpose).toBe("chat");
    expect(provenance.warnings.length).toBeGreaterThan(0);
    expect(provenance.citations).toEqual([]);
    expect(() => aiProvenanceSchema.parse(provenance)).not.toThrow();
  });

  it("produces a degraded provenance object with the reason recorded", () => {
    const provenance = degradedAiProvenance({
      purpose: "document_generation",
      provider: "openai",
      model: "gpt-4.1",
      reason: "provider returned no content",
    });
    expect(provenance.aiMode).toBe("degraded");
    expect(provenance.purpose).toBe("document_generation");
    expect(provenance.warnings[0]).toContain("no content");
    expect(provenance.confidence).toBe("low");
    expect(() => aiProvenanceSchema.parse(provenance)).not.toThrow();
  });

  it("produces a live provenance object with default warnings", () => {
    const provenance = liveAiProvenance({
      purpose: "business_naming",
      provider: "openai",
      model: "gpt-4.1",
    });
    expect(provenance.aiMode).toBe("live");
    expect(provenance.purpose).toBe("business_naming");
    expect(provenance.provider).toBe("openai");
    expect(provenance.model).toBe("gpt-4.1");
    expect(() => aiProvenanceSchema.parse(provenance)).not.toThrow();
  });

  it("rejects an unrecognized aiMode", () => {
    const result = aiProvenanceSchema.safeParse({
      aiMode: "off",
      purpose: "chat",
      generatedAt: new Date().toISOString(),
      confidence: "low",
      warnings: [],
      citations: [],
    });
    expect(result.success).toBe(false);
  });

  it("requires a purpose field", () => {
    const result = aiProvenanceSchema.safeParse({
      aiMode: "live",
      provider: "openai",
      model: "gpt-4.1",
      generatedAt: new Date().toISOString(),
      confidence: "medium",
      warnings: [],
      citations: [],
    });
    expect(result.success).toBe(false);
  });
});
