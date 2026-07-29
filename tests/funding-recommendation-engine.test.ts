import { describe, expect, it } from "vitest";
import type { FinancingProfileInput } from "@shared/financing";
import {
  buildFinancingApplicationPackage,
  buildOpportunityDiscoveryPlan,
  generateFinancingRecommendations,
} from "../server/engines/funding/funding-recommendation-engine";

function profile(
  overrides: Partial<FinancingProfileInput> = {},
): FinancingProfileInput {
  return {
    fundingAmount: 40_000,
    intendedUse: "working_capital",
    intendedUseDetails:
      "Hire two employees, purchase seasonal inventory, and preserve a three-month operating reserve.",
    businessStage: "early_revenue",
    formationStatus: "formed",
    monthsInBusiness: 18,
    monthlyRevenue: 18_000,
    annualRevenue: 216_000,
    monthlyCashFlow: 4_000,
    profitable: true,
    creditBand: "700_749",
    existingMonthlyDebtPayments: 500,
    industry: "Commercial landscaping",
    state: "CA",
    collateralTypes: [],
    availableCollateralValue: 0,
    outstandingInvoiceValue: 0,
    ownerContributionAvailable: 8_000,
    ownershipAttributes: [],
    demographicsConsent: false,
    certifications: [],
    desiredFundingSpeed: "within_90_days",
    preferredMonthlyPayment: 1_200,
    personalGuaranteeWilling: true,
    equityWilling: false,
    adverseCreditEvents: [],
    monthsSinceMostRecentAdverseEvent: null,
    canDocumentIncome: true,
    canProvideBankStatements: true,
    revenuePredictability: "high",
    hasBusinessPlan: true,
    hasFinancialStatements: true,
    hasTaxReturns: true,
    hasAccountsReceivableAging: false,
    hasCollateralDocumentation: false,
    preferredPaths: [],
    includeHighCostLastResort: false,
    recommendationCount: 5,
    ...overrides,
  };
}

describe("deterministic financing recommendation engine", () => {
  it("returns three to five ranked paths with the exact configured weights", () => {
    const result = generateFinancingRecommendations(profile(), {
      now: new Date("2026-07-29T12:00:00.000Z"),
    });

    expect(result.recommendations).toHaveLength(5);
    expect(result.recommendations.map((item) => item.rank)).toEqual([
      1, 2, 3, 4, 5,
    ]);
    for (const recommendation of result.recommendations) {
      expect(recommendation.scoreBreakdown.weights).toEqual({
        eligibility: 30,
        affordability: 25,
        cost: 15,
        purpose: 10,
        speed: 10,
        preferences: 10,
      });
      expect(recommendation.fitScore).toBeGreaterThanOrEqual(0);
      expect(recommendation.fitScore).toBeLessThanOrEqual(100);
      expect(recommendation.sponsored).toBe(false);
    }
  });

  it("produces the same fingerprint and rankings for the same profile", () => {
    const input = profile();
    const first = generateFinancingRecommendations(input, {
      now: new Date("2026-07-29T12:00:00.000Z"),
    });
    const second = generateFinancingRecommendations(input, {
      now: new Date("2026-07-30T12:00:00.000Z"),
    });

    expect(first.profileFingerprint).toBe(second.profileFingerprint);
    expect(first.recommendations).toEqual(second.recommendations);
  });

  it("applies hard gates before ranking", () => {
    const result = generateFinancingRecommendations(
      profile({
        ownerContributionAvailable: 0,
        monthsInBusiness: 0,
        monthlyRevenue: 0,
        annualRevenue: 0,
        monthlyCashFlow: -1_000,
        canDocumentIncome: false,
        canProvideBankStatements: false,
        revenuePredictability: "low",
        equityWilling: false,
      }),
    );
    const excluded = new Map(
      result.excludedPaths.map((item) => [item.pathId, item.reason]),
    );

    expect(excluded.has("owner_bootstrap")).toBe(true);
    expect(excluded.has("bank_credit_union")).toBe(true);
    expect(excluded.has("business_line_of_credit")).toBe(true);
    expect(excluded.has("revenue_based")).toBe(true);
    expect(excluded.has("crowdfunding_equity")).toBe(true);
    expect(excluded.has("high_cost_short_term")).toBe(true);
  });

  it("never surfaces high-cost short-term financing without explicit urgent opt-in", () => {
    const hidden = generateFinancingRecommendations(
      profile({
        desiredFundingSpeed: "within_7_days",
        includeHighCostLastResort: false,
      }),
    );
    expect(
      hidden.recommendations.some(
        (item) => item.pathId === "high_cost_short_term",
      ),
    ).toBe(false);

    const shown = generateFinancingRecommendations(
      profile({
        recommendationCount: 5,
        desiredFundingSpeed: "within_7_days",
        includeHighCostLastResort: true,
        preferredPaths: ["high_cost_short_term"],
      }),
    );
    const lastResort = shown.recommendations.find(
      (item) => item.pathId === "high_cost_short_term",
    );
    expect(lastResort).toBeDefined();
    expect(lastResort?.rank).toBe(shown.recommendations.length);
    expect(lastResort?.riskWarnings[0]).toMatch(/last resort/i);
    expect(lastResort?.estimatedCost.kind).toBe("factor_rate");
    expect(lastResort?.paymentEstimate.status).toBe("quote_required");
  });

  it("uses only the verified SBA Microloan range for an APR estimate", () => {
    const result = generateFinancingRecommendations(profile());
    const microloan = result.recommendations.find(
      (item) => item.pathId === "cdfi_microloan",
    );

    expect(microloan).toBeDefined();
    expect(microloan?.estimatedCost).toMatchObject({
      kind: "apr_range",
      minimumApr: 8,
      maximumApr: 13,
      verified: true,
    });
    expect(microloan?.paymentEstimate.status).toBe("estimated_range");

    const otherDebt = result.recommendations.filter(
      (item) =>
        !["cdfi_microloan", "owner_bootstrap", "grants_non_dilutive"].includes(
          item.pathId,
        ),
    );
    for (const recommendation of otherDebt) {
      expect(recommendation.estimatedCost.minimumApr).toBeUndefined();
      expect(recommendation.estimatedCost.maximumApr).toBeUndefined();
    }
  });

  it("builds a blend that does not exceed the stated funding need", () => {
    const input = profile({
      fundingAmount: 100_000,
      ownerContributionAvailable: 20_000,
      intendedUse: "research_development",
      preferredPaths: ["grants_non_dilutive"],
    });
    const result = generateFinancingRecommendations(input);

    expect(result.blendedStrategy.recommended).toBe(true);
    expect(result.blendedStrategy.components[0]?.pathId).toBe(
      "owner_bootstrap",
    );
    expect(result.blendedStrategy.totalTarget).toBeLessThanOrEqual(
      input.fundingAmount,
    );
    expect(
      result.blendedStrategy.components.some(
        (item) => item.pathId === "grants_non_dilutive",
      ),
    ).toBe(true);
  });

  it("uses voluntary ownership details only with consent and never lowers fit", () => {
    const baseline = generateFinancingRecommendations(profile());
    const consented = generateFinancingRecommendations(
      profile({
        demographicsConsent: true,
        ownershipAttributes: ["woman_owned", "veteran_owned"],
      }),
    );
    const baselineGrant = baseline.recommendations.find(
      (item) => item.pathId === "grants_non_dilutive",
    );
    const consentedGrant = consented.recommendations.find(
      (item) => item.pathId === "grants_non_dilutive",
    );

    expect(consentedGrant?.fitScore ?? 0).toBeGreaterThanOrEqual(
      baselineGrant?.fitScore ?? 0,
    );
    expect(
      consented.opportunityDiscovery.filters.voluntaryOwnershipAttributes,
    ).toEqual(["woman_owned", "veteran_owned"]);
  });

  it("returns authoritative search starting points, not claimed opportunity matches", () => {
    const discovery = buildOpportunityDiscoveryPlan(profile());

    expect(discovery.matchStatus).toBe("search_plan_not_verified_matches");
    expect(discovery.searches.map((item) => item.category)).toEqual([
      "grant",
      "cdfi",
      "sba_local_assistance",
    ]);
    expect(discovery.searches.every((item) => item.url.startsWith("https://"))).toBe(
      true,
    );
    expect(discovery.disclosure).toMatch(/not verified open opportunities/i);
  });

  it("does not use prohibited outcome language", () => {
    const serialized = JSON.stringify(generateFinancingRecommendations(profile()));
    expect(serialized).not.toMatch(/\bapproved\b/i);
    expect(serialized).not.toMatch(/\bguaranteed\b/i);
  });

  it("builds an application package without submitting an application", () => {
    const application = buildFinancingApplicationPackage(profile(), [
      "cdfi_microloan",
      "sba_backed",
    ]);

    expect(application.selectedPaths).toEqual([
      "cdfi_microloan",
      "sba_backed",
    ]);
    expect(application.questionsForProvider).toContain(
      "What is the exact funded amount after every fee?",
    );
    expect(application.disclaimer).toMatch(/educational/i);
  });
});
