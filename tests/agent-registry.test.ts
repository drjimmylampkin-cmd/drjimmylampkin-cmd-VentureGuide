import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../server/engines/funding/funding-refresh-engine", () => ({
  refreshFundingOptionsFromVerifiedCandidates: vi.fn(),
}));

vi.mock("../server/engines/resources/resource-refresh-engine", () => ({
  refreshResourcesFromVerifiedCandidates: vi.fn(),
}));

vi.mock("../server/engines/naming/name-generator-engine", async () => {
  const actual = await vi.importActual<
    typeof import("../server/engines/naming/name-generator-engine")
  >("../server/engines/naming/name-generator-engine");
  return {
    ...actual,
    generateBusinessNames: vi.fn(),
  };
});

vi.mock("../server/engines/tutor/tutor-engine", () => ({
  generateTutorReply: vi.fn(),
}));

import {
  agentRegistry,
  listAgents,
} from "../server/agents/agent-registry";
import { generateBusinessNames } from "../server/engines/naming/name-generator-engine";
import { generateTutorReply } from "../server/engines/tutor/tutor-engine";
import { refreshFundingOptionsFromVerifiedCandidates } from "../server/engines/funding/funding-refresh-engine";
import { refreshResourcesFromVerifiedCandidates } from "../server/engines/resources/resource-refresh-engine";

describe("agent registry — metadata", () => {
  it("lists all four agents with stable names", () => {
    const names = listAgents().map((a) => a.name).sort();
    expect(names).toEqual([
      "funding_refresh",
      "naming",
      "resources_refresh",
      "tutor",
    ]);
  });

  it("marks refresh agents as admin-only and user agents as not", () => {
    expect(agentRegistry.naming.requiresAdmin).toBe(false);
    expect(agentRegistry.tutor.requiresAdmin).toBe(false);
    expect(agentRegistry.funding_refresh.requiresAdmin).toBe(true);
    expect(agentRegistry.resources_refresh.requiresAdmin).toBe(true);
  });
});

describe("agent registry — run", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("wraps the naming engine and returns success metadata", async () => {
    vi.mocked(generateBusinessNames).mockResolvedValueOnce({
      suggestions: [],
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
      warnings: ["check trademark"],
    });

    const result = await agentRegistry.naming.run({
      industry: "software",
      userId: "user-1",
    });

    expect(result.success).toBe(true);
    expect(result.agent).toBe("naming");
    expect(result.warnings).toContain("check trademark");
    expect(typeof result.durationMs).toBe("number");
  });

  it("returns success:false when the underlying engine throws", async () => {
    vi.mocked(generateBusinessNames).mockRejectedValueOnce(
      new Error("AI returned non-JSON"),
    );

    const result = await agentRegistry.naming.run({
      industry: "tech",
      userId: "user-1",
    });
    expect(result.success).toBe(false);
    expect(result.error).toBe("AI returned non-JSON");
  });

  it("delegates funding_refresh to the verified refresh engine", async () => {
    vi.mocked(refreshFundingOptionsFromVerifiedCandidates).mockResolvedValueOnce({
      added: 0,
      rejected: 0,
      unverified: 0,
      errors: ["disabled"],
      provenance: {
        aiMode: "disabled",
        purpose: "funding_recommendation",
        generatedAt: new Date().toISOString(),
        confidence: "low",
        warnings: ["disabled"],
        citations: [],
      },
    });

    const result = await agentRegistry.funding_refresh.run({});
    expect(result.success).toBe(true);
    expect(refreshFundingOptionsFromVerifiedCandidates).toHaveBeenCalled();
  });

  it("delegates resources_refresh to the verified refresh engine", async () => {
    vi.mocked(refreshResourcesFromVerifiedCandidates).mockResolvedValueOnce({
      added: 0,
      rejected: 0,
      unverified: 0,
      errors: [],
      provenance: {
        aiMode: "disabled",
        purpose: "resource_discovery",
        generatedAt: new Date().toISOString(),
        confidence: "low",
        warnings: [],
        citations: [],
      },
    });

    const result = await agentRegistry.resources_refresh.run({});
    expect(result.success).toBe(true);
    expect(refreshResourcesFromVerifiedCandidates).toHaveBeenCalled();
  });

  it("requires topic and userMessage for the tutor agent", async () => {
    const result = await agentRegistry.tutor.run({});
    expect(result.success).toBe(false);
    expect(result.error).toMatch(/topic and userMessage/);
  });

  it("delegates tutor.run to generateTutorReply when input is valid", async () => {
    vi.mocked(generateTutorReply).mockResolvedValueOnce({
      text: "ok",
      provenance: {
        aiMode: "live",
        purpose: "tutor",
        provider: "openai",
        model: "gpt-4.1",
        generatedAt: new Date().toISOString(),
        confidence: "medium",
        warnings: [],
        citations: [],
      },
    });

    const result = await agentRegistry.tutor.run({
      topic: "business_formation",
      skillLevel: "beginner",
      userMessage: "Where do I start?",
      userId: "user-1",
    });
    expect(result.success).toBe(true);
    expect(generateTutorReply).toHaveBeenCalledWith(
      expect.objectContaining({ userId: "user-1" }),
    );
  });
});
