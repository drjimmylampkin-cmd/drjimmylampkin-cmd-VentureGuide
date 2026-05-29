import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../server/services/ai-run.service", () => ({
  recordAiRun: vi.fn(),
}));

import {
  generateLLMText,
  resetLLMGatewayForTests,
} from "../server/llm/llm-gateway";
import { recordAiRun } from "../server/services/ai-run.service";

describe("LLM gateway auto-logging", () => {
  beforeEach(() => {
    delete process.env.OPENAI_API_KEY;
    delete process.env.AI_INTEGRATIONS_OPENAI_API_KEY;
    resetLLMGatewayForTests();
    vi.mocked(recordAiRun).mockReset();
  });

  it("records every LLM call to ai_runs, even when the provider is disabled", async () => {
    await generateLLMText({
      purpose: "chat",
      messages: [
        { role: "system", content: "You are a tester." },
        { role: "user", content: "hello" },
      ],
    });

    expect(recordAiRun).toHaveBeenCalledTimes(1);
    const call = vi.mocked(recordAiRun).mock.calls[0][0];
    expect(call.request.purpose).toBe("chat");
    expect(call.result.provenance.aiMode).toBe("disabled");
    expect(call.metadata).toMatchObject({ source: "llm-gateway" });
  });

  it("forwards the warning string as `error` for non-live runs so admins can filter", async () => {
    await generateLLMText({
      purpose: "tutor",
      messages: [{ role: "user", content: "x" }],
    });

    const call = vi.mocked(recordAiRun).mock.calls[0][0];
    expect(call.error).toBeDefined();
    expect(call.error?.length).toBeGreaterThan(0);
  });
});
