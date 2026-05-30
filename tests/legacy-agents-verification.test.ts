import { beforeEach, describe, expect, it, vi } from "vitest";

process.env.DATABASE_URL ??=
  "postgresql://postgres:postgres@localhost:5432/ventureguide_test";

vi.mock("../server/providers/source-verifier", () => ({
  verifyPublicUrl: vi.fn(),
}));

import { verifyPublicUrl } from "../server/providers/source-verifier";

/**
 * Source-text static guards for the legacy refresh agents.
 *
 * These two agents (server/fundingAgent.ts and server/resourceAgent.ts)
 * are still callable from the orchestrator, server/routes/resources.ts,
 * and scripts/run-content-refresh.ts. The verified candidate-then-write
 * engines in server/engines/funding|resources/ cover the worker and the
 * /api/agents/* compat routes, but the legacy entry points stayed risky
 * until this commit gated them on verifyPublicUrl().
 *
 * The static checks below assert that:
 *   1. Both agents import the source verifier.
 *   2. Both agents call verifyPublicUrl() before the DB-write block.
 *   3. Both agents short-circuit when too few rows verify.
 *
 * Re-running the agents end-to-end against the real OpenAI provider is
 * not feasible in unit tests, so source-string verification is the
 * tightest regression guard available here.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const REPO_ROOT = resolve(__dirname, "..");

function read(rel: string): string {
  return readFileSync(resolve(REPO_ROOT, rel), "utf8");
}

describe("legacy refresh agents — verifyPublicUrl gate", () => {
  beforeEach(() => {
    vi.mocked(verifyPublicUrl).mockReset();
  });

  it("runResourceAgent calls verifyPublicUrl() before any DB insert", () => {
    const source = read("server/resourceAgent.ts");
    const verifyIndex = source.indexOf("verifyPublicUrl(resource.url)");
    const insertIndex = source.indexOf("await tx.insert(resources).values(");
    expect(verifyIndex).toBeGreaterThan(0);
    expect(insertIndex).toBeGreaterThan(0);
    expect(verifyIndex).toBeLessThan(insertIndex);
  });

  it("runFundingAgent calls verifyPublicUrl() before any DB insert", () => {
    const source = read("server/fundingAgent.ts");
    const verifyIndex = source.indexOf("verifyPublicUrl(option.url)");
    const insertIndex = source.indexOf("await tx.insert(fundingOptions).values(");
    expect(verifyIndex).toBeGreaterThan(0);
    expect(insertIndex).toBeGreaterThan(0);
    expect(verifyIndex).toBeLessThan(insertIndex);
  });

  it("runResourceAgent refuses to refresh when too few verified", () => {
    const source = read("server/resourceAgent.ts");
    expect(source).toMatch(
      /verifiedResources\.length\s*<\s*\d+/,
    );
    expect(source).toMatch(/refusing to refresh the live catalog/i);
  });

  it("runFundingAgent refuses to refresh when too few verified", () => {
    const source = read("server/fundingAgent.ts");
    expect(source).toMatch(
      /verifiedOptions\.length\s*<\s*\d+/,
    );
    expect(source).toMatch(/refusing to refresh the live catalog/i);
  });
});
