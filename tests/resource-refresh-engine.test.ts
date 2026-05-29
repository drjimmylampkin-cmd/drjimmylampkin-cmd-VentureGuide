import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SourceVerificationResult } from "../server/providers/source-verifier";

vi.mock("../server/engines/ai/ai-gateway", () => ({
  generateAiText: vi.fn(),
}));

const dbTransactionMock = vi.fn();

vi.mock("../server/db", () => ({
  db: {
    transaction: (fn: unknown) => dbTransactionMock(fn),
  },
}));

import { generateAiText } from "../server/engines/ai/ai-gateway";
import {
  isTrustedResourceDomain,
  refreshResourcesFromVerifiedCandidates,
} from "../server/engines/resources/resource-refresh-engine";

function mockAi(text: string, mode: "live" | "disabled" | "degraded" = "live") {
  vi.mocked(generateAiText).mockResolvedValueOnce({
    text,
    provenance: {
      aiMode: mode,
      purpose: "resource_discovery",
      provider: "openai",
      model: "gpt-4.1",
      generatedAt: new Date().toISOString(),
      confidence: "medium",
      warnings: [],
      citations: [],
    },
  });
}

function trustedCandidates(): unknown[] {
  return [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({
    title: `Resource ${n}`,
    type: "Guide",
    format: "Web",
    description: "x",
    url: `https://sba.gov/resource-${n}`,
    sourceAuthority: "SBA",
  }));
}

describe("resource refresh engine — trusted-domain + verify", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    dbTransactionMock.mockReset();
    dbTransactionMock.mockImplementation(async () => undefined);
  });

  it("classifies trusted vs untrusted domains correctly", () => {
    expect(isTrustedResourceDomain("https://www.sba.gov/")).toBe(true);
    expect(isTrustedResourceDomain("https://forms.irs.gov/something")).toBe(
      true,
    );
    expect(isTrustedResourceDomain("https://medium.com/article")).toBe(false);
    expect(isTrustedResourceDomain("not a url")).toBe(false);
  });

  it("rejects untrusted-domain candidates before verifying", async () => {
    const candidates = trustedCandidates().concat([
      {
        title: "Untrusted",
        type: "Guide",
        format: "Web",
        description: "x",
        url: "https://medium.com/blog",
        sourceAuthority: "Medium",
      },
    ]);
    mockAi(JSON.stringify(candidates));
    const verifier = vi.fn(
      async (url: string): Promise<SourceVerificationResult> => ({
        url,
        verificationStatus: "verified",
        verificationMethod: "http_head",
        statusCode: 200,
        verifiedAt: new Date().toISOString(),
      }),
    );
    const result = await refreshResourcesFromVerifiedCandidates({ verifier });
    expect(result.rejected).toBe(1);
    expect(verifier).toHaveBeenCalledTimes(8);
    expect(result.added).toBe(8);
  });

  it("aborts without DB writes when fewer than 8 candidates verify", async () => {
    mockAi(JSON.stringify(trustedCandidates().slice(0, 5)));
    const verifier = vi.fn(
      async (url: string): Promise<SourceVerificationResult> => ({
        url,
        verificationStatus: "verified",
        verificationMethod: "http_head",
        statusCode: 200,
        verifiedAt: new Date().toISOString(),
      }),
    );
    const result = await refreshResourcesFromVerifiedCandidates({ verifier });
    expect(result.added).toBe(0);
    expect(dbTransactionMock).not.toHaveBeenCalled();
  });

  it("returns disabled provenance and zero writes when AI is unavailable", async () => {
    mockAi("", "disabled");
    const result = await refreshResourcesFromVerifiedCandidates({
      verifier: vi.fn(),
    });
    expect(result.added).toBe(0);
    expect(result.provenance.aiMode).toBe("disabled");
    expect(dbTransactionMock).not.toHaveBeenCalled();
  });
});
