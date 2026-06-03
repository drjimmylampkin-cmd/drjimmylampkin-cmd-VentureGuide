import { describe, expect, it } from "vitest";
import { scoreFundingEligibility } from "../server/engines/funding/funding-eligibility-engine";

const option = {
  id: 1,
  name: "Startup Microloan",
  category: "microloan",
  description: "Early-stage startup financing for new founders.",
  features: ["No revenue history required", "Fast approval"],
};

describe("scoreFundingEligibility", () => {
  it("rewards a preferred-category match", () => {
    const result = scoreFundingEligibility(
      { preferredCategories: ["microloan"] },
      option,
    );
    expect(result.score).toBeGreaterThan(50);
    expect(result.reasons.join(" ")).toMatch(/preferred category/i);
  });

  it("rewards an early-stage match for startup-oriented options", () => {
    const result = scoreFundingEligibility({ businessStage: "idea" }, option);
    expect(result.reasons.join(" ")).toMatch(/early-stage|startup/i);
  });

  it("blocks a large funding need against a microloan", () => {
    const result = scoreFundingEligibility({ fundingNeed: 500000 }, option);
    expect(result.blockers.join(" ")).toMatch(/microloan limits/i);
    expect(result.score).toBeLessThan(50);
  });

  it("clamps the score between 0 and 100", () => {
    const result = scoreFundingEligibility(
      { fundingNeed: 500000, creditScoreRange: "below_600" },
      {
        ...option,
        description: "Revenue-based credit line with strong credit checks.",
      },
    );
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(100);
  });
});
