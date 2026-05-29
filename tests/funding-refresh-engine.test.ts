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
import { refreshFundingOptionsFromVerifiedCandidates } from "../server/engines/funding/funding-refresh-engine";

function mockAi(text: string, mode: "live" | "disabled" | "degraded" = "live") {
  vi.mocked(generateAiText).mockResolvedValueOnce({
    text,
    provenance: {
      aiMode: mode,
      purpose: "funding_recommendation",
      provider: "openai",
      model: "gpt-4.1",
      generatedAt: new Date().toISOString(),
      confidence: "medium",
      warnings: [],
      citations: [],
    },
  });
}

function fiveCandidates(): unknown[] {
  return [1, 2, 3, 4, 5].map((n) => ({
    name: `Option ${n}`,
    category: "loans",
    iconType: "dollar",
    description: "x",
    features: ["a"],
    ctaText: "Apply",
    url: `https://example.com/${n}`,
    sourceAuthority: "Example",
  }));
}

describe("funding refresh engine — candidate-then-verify", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    dbTransactionMock.mockReset();
    dbTransactionMock.mockImplementation(async () => undefined);
  });

  it("aborts without DB writes when AI is unavailable", async () => {
    mockAi("", "disabled");
    const result = await refreshFundingOptionsFromVerifiedCandidates({
      verifier: vi.fn(),
    });
    expect(result.added).toBe(0);
    expect(result.errors.some((e) => e.includes("unavailable"))).toBe(true);
    expect(dbTransactionMock).not.toHaveBeenCalled();
  });

  it("aborts when AI returns invalid JSON", async () => {
    mockAi("not json");
    const result = await refreshFundingOptionsFromVerifiedCandidates({
      verifier: vi.fn(),
    });
    expect(result.added).toBe(0);
    expect(result.errors[0]).toMatch(/Failed to parse/);
    expect(dbTransactionMock).not.toHaveBeenCalled();
  });

  it("skips candidates that fail verification and aborts when too few survive", async () => {
    mockAi(JSON.stringify(fiveCandidates()));
    const verifier = vi.fn(
      async (url: string): Promise<SourceVerificationResult> => ({
        url,
        verificationStatus: "unverified",
        verificationMethod: "http_head",
        statusCode: 404,
        verifiedAt: new Date().toISOString(),
      }),
    );
    const result = await refreshFundingOptionsFromVerifiedCandidates({
      verifier,
    });
    expect(result.added).toBe(0);
    expect(result.unverified).toBe(5);
    expect(dbTransactionMock).not.toHaveBeenCalled();
  });

  it("writes to the catalog when enough candidates verify", async () => {
    mockAi(JSON.stringify(fiveCandidates()));
    const verifier = vi.fn(
      async (url: string): Promise<SourceVerificationResult> => ({
        url,
        verificationStatus: "verified",
        verificationMethod: "http_head",
        statusCode: 200,
        verifiedAt: new Date().toISOString(),
      }),
    );
    dbTransactionMock.mockImplementation(async () => undefined);
    const result = await refreshFundingOptionsFromVerifiedCandidates({
      verifier,
    });
    expect(result.added).toBe(5);
    expect(dbTransactionMock).toHaveBeenCalledTimes(1);
  });

  it("rejects duplicate name/url combinations before verification", async () => {
    const duplicated = [
      ...fiveCandidates(),
      ...fiveCandidates(),
    ];
    mockAi(JSON.stringify(duplicated));
    const verifier = vi.fn(
      async (url: string): Promise<SourceVerificationResult> => ({
        url,
        verificationStatus: "verified",
        verificationMethod: "http_head",
        statusCode: 200,
        verifiedAt: new Date().toISOString(),
      }),
    );
    const result = await refreshFundingOptionsFromVerifiedCandidates({
      verifier,
    });
    expect(result.rejected).toBe(5);
    expect(verifier).toHaveBeenCalledTimes(5);
  });
});
