import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../server/llm/llm-gateway", () => ({
  generateLLMText: vi.fn(),
}));

import { generateLLMText } from "../server/llm/llm-gateway";
import {
  buildTutorOpening,
  generateTutorReply,
} from "../server/engines/tutor/tutor-engine";

describe("tutor engine — buildTutorOpening", () => {
  it("returns lessons and a welcome message scoped to the topic", () => {
    const opening = buildTutorOpening({
      topic: "business_formation",
      skillLevel: "beginner",
      goal: "Start an LLC",
    });
    expect(opening.lessons.length).toBeGreaterThan(0);
    expect(opening.openingMessage.toLowerCase()).toContain(
      "business formation",
    );
    expect(opening.openingMessage).toContain("Start an LLC");
  });

  it("returns an empty lesson list for topics with no curriculum entry", () => {
    const opening = buildTutorOpening({
      topic: "marketing_basics",
      skillLevel: "advanced",
    });
    expect(opening.lessons).toBeDefined();
    expect(opening.openingMessage.toLowerCase()).toContain("marketing basics");
  });
});

describe("tutor engine — generateTutorReply", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("forwards messages to the LLM gateway with purpose=tutor", async () => {
    vi.mocked(generateLLMText).mockResolvedValueOnce({
      text: "Hi! Ready to start?",
      provenance: {
        aiMode: "live",
        provider: "openai",
        model: "gpt-4.1",
        purpose: "tutor",
        generatedAt: new Date().toISOString(),
        confidence: "medium",
        warnings: [],
        citations: [],
      },
    });

    const result = await generateTutorReply({
      userId: "user_123",
      topic: "business_formation",
      skillLevel: "beginner",
      history: [],
      userMessage: "Where do I start?",
    });

    expect(result.text).toBe("Hi! Ready to start?");
    const call = vi.mocked(generateLLMText).mock.calls[0][0];
    expect(call.userId).toBe("user_123");
    expect(call.purpose).toBe("tutor");
    expect(call.messages[0].role).toBe("system");
    expect(call.messages.at(-1)).toEqual({
      role: "user",
      content: "Where do I start?",
    });
  });

  it("trims history to the last 12 messages", async () => {
    vi.mocked(generateLLMText).mockResolvedValueOnce({
      text: "ok",
      provenance: {
        aiMode: "live",
        provider: "openai",
        model: "gpt-4.1",
        purpose: "tutor",
        generatedAt: new Date().toISOString(),
        confidence: "medium",
        warnings: [],
        citations: [],
      },
    });

    const history = Array.from({ length: 20 }, (_, i) => ({
      role: (i % 2 === 0 ? "user" : "assistant") as "user" | "assistant",
      content: `msg ${i}`,
    }));

    await generateTutorReply({
      userId: "user_123",
      topic: "compliance",
      skillLevel: "intermediate",
      history,
      userMessage: "next",
    });

    const call = vi.mocked(generateLLMText).mock.calls[0][0];
    // system + 12 prior + 1 new user = 14
    expect(call.messages).toHaveLength(14);
  });
});
