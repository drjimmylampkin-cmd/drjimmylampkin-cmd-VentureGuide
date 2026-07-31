import { describe, expect, it, vi } from "vitest";

vi.mock("../server/llm/llm-gateway", () => ({
  generateLLMText: vi.fn(),
}));

import { generateLLMText } from "../server/llm/llm-gateway";
import {
  buildUserPrompt,
  filterNameSuggestions,
  generateBusinessNames,
  NameGeneratorError,
} from "../server/engines/naming/name-generator-engine";

describe("name generator engine — pure helpers", () => {
  it("filters out high-risk terms", () => {
    const filtered = filterNameSuggestions([
      { name: "Acme Cannabis Holdings", risk: "low", explanation: "x" },
      { name: "Beta Consulting", risk: "low", explanation: "x" },
    ]);
    expect(filtered.map((s) => s.name)).toEqual(["Beta Consulting"]);
  });

  it("filters out names missing approved suffixes", () => {
    const filtered = filterNameSuggestions([
      { name: "Acme Management LLC", risk: "low", explanation: "x" },
      { name: "Beta Co", risk: "low", explanation: "x" },
    ]);
    expect(filtered.map((s) => s.name)).toEqual(["Acme Management LLC"]);
  });

  it("includes pro-only style guidance only for pro users", () => {
    const proPrompt = buildUserPrompt(
      { industry: "tech", nameStyle: "playful" },
      true,
    );
    const freePrompt = buildUserPrompt(
      { industry: "tech", nameStyle: "playful" },
      false,
    );
    expect(proPrompt).toContain("playful");
    expect(freePrompt).not.toContain("playful");
  });

  it("mentions the state when provided", () => {
    const prompt = buildUserPrompt(
      { industry: "tech", state: "Delaware" },
      false,
    );
    expect(prompt).toContain("Delaware");
  });
});

describe("name generator engine — generateBusinessNames", () => {
  it("returns an empty result with provenance when the AI is disabled", async () => {
    vi.mocked(generateLLMText).mockResolvedValueOnce({
      text: "",
      provenance: {
        aiMode: "disabled",
        purpose: "business_naming",
        generatedAt: new Date().toISOString(),
        confidence: "low",
        warnings: ["disabled"],
        citations: [],
      },
    });
    const result = await generateBusinessNames({
      data: { industry: "software" },
      isPro: false,
    });
    expect(result.suggestions).toEqual([]);
    expect(result.provenance.aiMode).toBe("disabled");
  });

  it("raises NameGeneratorError on non-JSON output", async () => {
    vi.mocked(generateLLMText).mockResolvedValueOnce({
      text: "I cannot do that",
      provenance: {
        aiMode: "live",
        purpose: "business_naming",
        provider: "openai",
        model: "gpt-4.1",
        generatedAt: new Date().toISOString(),
        confidence: "medium",
        warnings: [],
        citations: [],
      },
    });

    await expect(
      generateBusinessNames({ data: { industry: "software" }, isPro: false }),
    ).rejects.toBeInstanceOf(NameGeneratorError);
  });

  it("raises NameGeneratorError when too few valid names survive filtering", async () => {
    const tooFew = JSON.stringify([
      { name: "Acme Cannabis Holdings", risk: "low", explanation: "x" },
      { name: "Crypto Beta", risk: "low", explanation: "x" },
      { name: "Delta", risk: "low", explanation: "x" },
      { name: "Echo", risk: "low", explanation: "x" },
      { name: "Foxtrot", risk: "low", explanation: "x" },
    ]);
    vi.mocked(generateLLMText).mockResolvedValueOnce({
      text: tooFew,
      provenance: {
        aiMode: "live",
        purpose: "business_naming",
        provider: "openai",
        model: "gpt-4.1",
        generatedAt: new Date().toISOString(),
        confidence: "medium",
        warnings: [],
        citations: [],
      },
    });

    await expect(
      generateBusinessNames({ data: { industry: "software" }, isPro: false }),
    ).rejects.toBeInstanceOf(NameGeneratorError);
  });

  it("returns suggestions, provenance, and a verification warning on success", async () => {
    const good = JSON.stringify([
      { name: "Acme Management LLC", risk: "low", explanation: "x" },
      { name: "Beta Consulting", risk: "low", explanation: "x" },
      { name: "Charlie Solutions", risk: "low", explanation: "x" },
      { name: "Delta Holdings", risk: "low", explanation: "x" },
      { name: "Echo Group", risk: "low", explanation: "x" },
    ]);
    vi.mocked(generateLLMText).mockResolvedValueOnce({
      text: good,
      provenance: {
        aiMode: "live",
        purpose: "business_naming",
        provider: "openai",
        model: "gpt-4.1",
        generatedAt: new Date().toISOString(),
        confidence: "medium",
        warnings: [],
        citations: [],
      },
    });

    const result = await generateBusinessNames({
      data: { industry: "software" },
      isPro: false,
      userId: "user-1",
    });
    expect(vi.mocked(generateLLMText).mock.calls[0][0].userId).toBe("user-1");
    expect(result.suggestions.length).toBe(5);
    expect(result.provenance.aiMode).toBe("live");
    expect(result.warnings.some((w) => w.toLowerCase().includes("trademark"))).toBe(true);
  });
});
