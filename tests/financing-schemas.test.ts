import { describe, expect, it } from "vitest";
import {
  financingCalculationSchema,
  financingProfileSchema,
} from "@shared/financing";

const validProfile = {
  fundingAmount: 25_000,
  intendedUse: "working_capital",
  intendedUseDetails: "Purchase inventory and fund payroll for three months.",
  businessStage: "early_revenue",
  formationStatus: "formed",
  monthsInBusiness: 10,
  monthlyRevenue: 10_000,
  annualRevenue: 120_000,
  monthlyCashFlow: 2_000,
  profitable: true,
  creditBand: "650_699",
  existingMonthlyDebtPayments: 250,
  industry: "Retail",
  state: "ca",
  collateralTypes: [],
  availableCollateralValue: 0,
  outstandingInvoiceValue: 0,
  ownerContributionAvailable: 2_500,
  ownershipAttributes: [],
  demographicsConsent: false,
  certifications: [],
  desiredFundingSpeed: "within_30_days",
  preferredMonthlyPayment: 800,
  personalGuaranteeWilling: true,
  equityWilling: false,
  adverseCreditEvents: [],
  canDocumentIncome: true,
  canProvideBankStatements: true,
  revenuePredictability: "moderate",
  hasBusinessPlan: true,
  hasFinancialStatements: true,
  hasTaxReturns: false,
  hasAccountsReceivableAging: false,
  hasCollateralDocumentation: false,
  preferredPaths: [],
  includeHighCostLastResort: false,
  recommendationCount: 5,
};

describe("financing request schemas", () => {
  it("normalizes the state and applies safe defaults", () => {
    const result = financingProfileSchema.parse(validProfile);
    expect(result.state).toBe("CA");
    expect(result.monthsSinceMostRecentAdverseEvent).toBeUndefined();
  });

  it("requires consent before using voluntary ownership attributes", () => {
    const result = financingProfileSchema.safeParse({
      ...validProfile,
      ownershipAttributes: ["woman_owned"],
      demographicsConsent: false,
    });
    expect(result.success).toBe(false);
  });

  it("rejects an unknown state abbreviation", () => {
    const result = financingProfileSchema.safeParse({
      ...validProfile,
      state: "ZZ",
    });
    expect(result.success).toBe(false);
  });

  it("does not allow prefer-not-to-say with other attributes", () => {
    const result = financingProfileSchema.safeParse({
      ...validProfile,
      ownershipAttributes: ["prefer_not_to_say", "veteran_owned"],
      demographicsConsent: true,
    });
    expect(result.success).toBe(false);
  });

  it("limits recommendation output to three through five paths", () => {
    expect(
      financingProfileSchema.safeParse({
        ...validProfile,
        recommendationCount: 2,
      }).success,
    ).toBe(false);
    expect(
      financingProfileSchema.safeParse({
        ...validProfile,
        recommendationCount: 6,
      }).success,
    ).toBe(false);
  });

  it("rejects invalid factor rates and terms", () => {
    expect(
      financingCalculationSchema.safeParse({
        calculationType: "factor_rate",
        advanceAmount: 10_000,
        factorRate: 1,
        estimatedTermDays: 180,
      }).success,
    ).toBe(false);
    expect(
      financingCalculationSchema.safeParse({
        calculationType: "amortizing",
        principal: 10_000,
        annualPercentageRate: 10,
        termMonths: 0,
      }).success,
    ).toBe(false);
  });
});
