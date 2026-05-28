import { describe, expect, it } from "vitest";
import type { FundingOption, FundingProfile } from "@shared/schema";
import { rankFundingOptions } from "../server/engines/funding/funding-recommendation-engine";

function makeOption(overrides: Partial<FundingOption>): FundingOption {
  return {
    id: 1,
    name: "Generic Option",
    category: "grant",
    iconType: "dollar",
    description: "Generic funding option for testing.",
    features: [],
    ctaText: "Apply",
    url: "https://example.com",
    sourceAuthority: null,
    active: "true",
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  } as FundingOption;
}

function makeProfile(
  overrides: Partial<
    Pick<
      FundingProfile,
      | "businessStage"
      | "monthlyRevenue"
      | "creditScoreRange"
      | "fundingNeed"
      | "preferredCategories"
    >
  > = {},
) {
  return {
    businessStage: "startup",
    monthlyRevenue: 5000,
    creditScoreRange: "fair",
    fundingNeed: 50000,
    preferredCategories: ["grant"],
    ...overrides,
  };
}

describe("funding recommendation engine", () => {
  it("ranks options matching preferred categories higher", () => {
    const options = [
      makeOption({ id: 1, name: "SBA Loan", category: "loan" }),
      makeOption({ id: 2, name: "Small Business Grant", category: "grant" }),
    ];
    const ranked = rankFundingOptions(makeProfile(), options);
    expect(ranked[0].option.id).toBe(2);
    expect(ranked[0].reasons.some((r) => r.includes("preferred"))).toBe(true);
  });

  it("scores deterministically when called twice with the same input", () => {
    const options = [
      makeOption({ id: 1, name: "Loan A", category: "loan" }),
      makeOption({ id: 2, name: "Grant A", category: "grant" }),
      makeOption({ id: 3, name: "Loan B", category: "loan" }),
    ];
    const profile = makeProfile();
    const a = rankFundingOptions(profile, options);
    const b = rankFundingOptions(profile, options);
    expect(a.map((r) => r.option.id)).toEqual(b.map((r) => r.option.id));
    expect(a.map((r) => r.score)).toEqual(b.map((r) => r.score));
  });

  it("warns about loan eligibility for low credit", () => {
    const options = [
      makeOption({ id: 1, name: "Bank Loan", category: "loan" }),
    ];
    const ranked = rankFundingOptions(
      makeProfile({ creditScoreRange: "poor" }),
      options,
    );
    expect(ranked[0].warnings.some((w) => w.toLowerCase().includes("credit"))).toBe(
      true,
    );
  });

  it("warns about grant revenue limits when monthly revenue is high", () => {
    const options = [
      makeOption({ id: 1, name: "Federal Grant", category: "grant" }),
    ];
    const ranked = rankFundingOptions(
      makeProfile({ monthlyRevenue: 500_000 }),
      options,
    );
    expect(ranked[0].warnings.some((w) => w.toLowerCase().includes("revenue"))).toBe(
      true,
    );
  });

  it("boosts loan options for large capital needs", () => {
    const options = [
      makeOption({ id: 1, name: "SBA 7(a) Loan", category: "loan" }),
      makeOption({ id: 2, name: "Pitch Competition Grant", category: "grant" }),
    ];
    const ranked = rankFundingOptions(
      makeProfile({
        fundingNeed: 500_000,
        preferredCategories: [],
        monthlyRevenue: 25_000,
      }),
      options,
    );
    expect(ranked[0].option.id).toBe(1);
  });

  it("scores stay within 0-100", () => {
    const options = [
      makeOption({ id: 1, name: "SBA Grant Loan", category: "grant" }),
    ];
    const ranked = rankFundingOptions(
      makeProfile({ fundingNeed: 10_000 }),
      options,
    );
    for (const item of ranked) {
      expect(item.score).toBeGreaterThanOrEqual(0);
      expect(item.score).toBeLessThanOrEqual(100);
    }
  });
});
