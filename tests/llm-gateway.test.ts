import { beforeEach, describe, expect, it } from "vitest";
import {
  generateLLMText,
  getLLMStatus,
  resetLLMGatewayForTests,
} from "../server/llm/llm-gateway";
import {
  appendGlobalAiPolicy,
  globalAiPolicyText,
} from "../server/llm/prompt-policy";
import { parseLlmJson, stripJsonCodeFence } from "../server/llm/json-parser";

describe("llm gateway — status / disabled mode", () => {
  beforeEach(() => {
    delete process.env.OPENAI_API_KEY;
    delete process.env.AI_INTEGRATIONS_OPENAI_API_KEY;
    resetLLMGatewayForTests();
  });

  it("reports the LLM as unconfigured when no key is set", () => {
    const status = getLLMStatus();
    expect(status.configured).toBe(false);
    expect(status.provider).toBeNull();
  });

  it("returns disabled provenance instead of fabricating text", async () => {
    const result = await generateLLMText({
      purpose: "chat",
      messages: [
        { role: "system", content: "You are a tester." },
        { role: "user", content: "Hello" },
      ],
    });
    expect(result.provenance.aiMode).toBe("disabled");
    expect(result.provenance.purpose).toBe("chat");
    expect(result.text).toContain("AI generation is unavailable");
  });

  it("returns an empty string when requireLive is set and AI is disabled", async () => {
    const result = await generateLLMText({
      purpose: "document_generation",
      requireLive: true,
      messages: [
        { role: "system", content: "x" },
        { role: "user", content: "y" },
      ],
    });
    expect(result.text).toBe("");
    expect(result.provenance.aiMode).toBe("disabled");
  });
});

describe("prompt policy", () => {
  it("appends the global policy text to system prompts", () => {
    const out = appendGlobalAiPolicy("You are a tutor.");
    expect(out).toContain("You are a tutor.");
    expect(out).toContain(globalAiPolicyText().trim().split("\n")[0]);
  });
});

describe("json-parser", () => {
  it("strips ```json fences", () => {
    const stripped = stripJsonCodeFence('```json\n{"ok":true}\n```');
    expect(stripped).toBe('{"ok":true}');
  });

  it("parses fenced JSON via parseLlmJson", () => {
    const parsed = parseLlmJson('```json\n{"a":1}\n```');
    expect(parsed).toEqual({ a: 1 });
  });
});
