import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const publicClaimSurfaces = [
  "client/src/pages/features.tsx",
  "client/src/pages/pricing.tsx",
  "client/src/pages/compliance.tsx",
  "client/src/pages/funding.tsx",
  "client/public/llms.txt",
  "server/openapi.ts",
];

const prohibitedClaims = [
  /automated filing/i,
  /automatic filing/i,
  /authoritative compliance/i,
  /50[- ]state authoritative/i,
  /investor[- ]readiness score/i,
  /score (?:a )?business plan for investor readiness/i,
  /production ML/i,
];

describe("public capability claims", () => {
  for (const path of publicClaimSurfaces) {
    it(`${path} does not overstate unverified capabilities`, () => {
      const content = readFileSync(resolve(process.cwd(), path), "utf8");

      for (const claim of prohibitedClaims) {
        expect(content, `${path} contains unsupported claim ${claim}`).not.toMatch(
          claim,
        );
      }
    });
  }

  it("keeps required limitations visible", () => {
    const features = readFileSync(
      resolve(process.cwd(), "client/src/pages/features.tsx"),
      "utf8",
    );
    const openapi = readFileSync(
      resolve(process.cwd(), "server/openapi.ts"),
      "utf8",
    );

    expect(features).toContain("official state and local authorities");
    expect(features).toContain("review and submit filings through official channels");
    expect(openapi).toContain("not investor validation");
    expect(openapi).toContain("requires_manual_review");
  });
});
