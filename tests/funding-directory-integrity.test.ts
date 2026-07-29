import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("funding provider directory integrity", () => {
  const source = readFileSync(
    new URL("../server/fundingAgent.ts", import.meta.url),
    "utf8",
  );

  it("does not ask a language model to invent providers or products", () => {
    expect(source).not.toContain('from "openai"');
    expect(source).not.toContain("chat.completions");
    expect(source).not.toContain("FUNDING_AGENT_PROMPT");
    expect(source).not.toMatch(/\bgpt-[\w.-]+/i);
  });

  it("refreshes only reviewed catalog entries that pass URL verification", () => {
    expect(source).toContain("for (const option of ALL_FUNDING_OPTIONS)");
    expect(source).toContain("verifyPublicUrl(option.url)");
    expect(source).toContain('verificationStatus !== "verified"');
    expect(source).toContain(
      "the live directory was not changed",
    );
  });
});
