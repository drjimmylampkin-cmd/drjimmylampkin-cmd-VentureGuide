import { z } from "zod";

export const financingPathIds = [
  "owner_bootstrap",
  "grants_non_dilutive",
  "cdfi_microloan",
  "sba_backed",
  "bank_credit_union",
  "business_line_of_credit",
  "equipment_invoice_financing",
  "revenue_based",
  "crowdfunding_equity",
  "high_cost_short_term",
] as const;

export const financingPurposeValues = [
  "startup_costs",
  "working_capital",
  "equipment",
  "inventory",
  "real_estate",
  "business_acquisition",
  "contract_fulfillment",
  "research_development",
  "marketing_growth",
  "refinance",
  "other",
] as const;

export const businessStageValues = [
  "idea",
  "pre_revenue",
  "early_revenue",
  "growth",
  "established",
] as const;

export const formationStatusValues = [
  "not_started",
  "in_progress",
  "formed",
] as const;

export const creditBandValues = [
  "unknown",
  "below_600",
  "600_649",
  "650_699",
  "700_749",
  "750_plus",
] as const;

export const fundingSpeedValues = [
  "flexible",
  "within_90_days",
  "within_30_days",
  "within_14_days",
  "within_7_days",
] as const;

export const collateralTypeValues = [
  "equipment",
  "real_estate",
  "inventory",
  "accounts_receivable",
  "cash",
  "other",
] as const;

export const ownershipAttributeValues = [
  "woman_owned",
  "minority_owned",
  "veteran_owned",
  "service_disabled_veteran_owned",
  "tribal_owned",
  "rural_business",
  "disability_owned",
  "prefer_not_to_say",
] as const;

export const adverseEventValues = [
  "bankruptcy",
  "business_default",
  "personal_default",
  "tax_lien",
  "judgment",
] as const;

export const revenuePredictabilityValues = [
  "unknown",
  "low",
  "moderate",
  "high",
] as const;

export const usJurisdictionValues = [
  "AL",
  "AK",
  "AZ",
  "AR",
  "CA",
  "CO",
  "CT",
  "DE",
  "DC",
  "FL",
  "GA",
  "HI",
  "ID",
  "IL",
  "IN",
  "IA",
  "KS",
  "KY",
  "LA",
  "ME",
  "MD",
  "MA",
  "MI",
  "MN",
  "MS",
  "MO",
  "MT",
  "NE",
  "NV",
  "NH",
  "NJ",
  "NM",
  "NY",
  "NC",
  "ND",
  "OH",
  "OK",
  "OR",
  "PA",
  "RI",
  "SC",
  "SD",
  "TN",
  "TX",
  "UT",
  "VT",
  "VA",
  "WA",
  "WV",
  "WI",
  "WY",
  "AS",
  "GU",
  "MP",
  "PR",
  "VI",
] as const;

export const financingPathIdSchema = z.enum(financingPathIds);

const optionalNonNegativeMoney = z
  .number()
  .finite()
  .min(0)
  .max(100_000_000)
  .nullable()
  .optional();

export const financingProfileSchema = z
  .object({
    fundingAmount: z.number().finite().positive().max(50_000_000),
    intendedUse: z.enum(financingPurposeValues),
    intendedUseDetails: z.string().trim().max(1_000).default(""),
    businessStage: z.enum(businessStageValues),
    formationStatus: z.enum(formationStatusValues),
    monthsInBusiness: z.number().int().min(0).max(1_200),
    monthlyRevenue: z.number().finite().min(0).max(100_000_000),
    annualRevenue: z.number().finite().min(0).max(1_000_000_000),
    monthlyCashFlow: z.number().finite().min(-100_000_000).max(100_000_000),
    profitable: z.boolean(),
    creditBand: z.enum(creditBandValues),
    existingMonthlyDebtPayments: z
      .number()
      .finite()
      .min(0)
      .max(100_000_000),
    industry: z.string().trim().min(2).max(120),
    state: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{2}$/, "State must be a two-letter US abbreviation")
      .refine(
        (value) =>
          (usJurisdictionValues as readonly string[]).includes(value),
        "State must be a valid US state or territory abbreviation",
      ),
    collateralTypes: z.array(z.enum(collateralTypeValues)).max(6).default([]),
    availableCollateralValue: z
      .number()
      .finite()
      .min(0)
      .max(100_000_000)
      .default(0),
    outstandingInvoiceValue: z
      .number()
      .finite()
      .min(0)
      .max(100_000_000)
      .default(0),
    ownerContributionAvailable: z
      .number()
      .finite()
      .min(0)
      .max(100_000_000)
      .default(0),
    ownershipAttributes: z
      .array(z.enum(ownershipAttributeValues))
      .max(8)
      .default([]),
    demographicsConsent: z.boolean().default(false),
    certifications: z
      .array(z.string().trim().min(1).max(100))
      .max(20)
      .default([]),
    desiredFundingSpeed: z.enum(fundingSpeedValues),
    preferredMonthlyPayment: optionalNonNegativeMoney,
    personalGuaranteeWilling: z.boolean(),
    equityWilling: z.boolean(),
    adverseCreditEvents: z
      .array(z.enum(adverseEventValues))
      .max(5)
      .default([]),
    monthsSinceMostRecentAdverseEvent: z
      .number()
      .int()
      .min(0)
      .max(1_200)
      .nullable()
      .optional(),
    canDocumentIncome: z.boolean(),
    canProvideBankStatements: z.boolean(),
    revenuePredictability: z.enum(revenuePredictabilityValues),
    hasBusinessPlan: z.boolean().default(false),
    hasFinancialStatements: z.boolean().default(false),
    hasTaxReturns: z.boolean().default(false),
    hasAccountsReceivableAging: z.boolean().default(false),
    hasCollateralDocumentation: z.boolean().default(false),
    preferredPaths: z.array(financingPathIdSchema).max(10).default([]),
    includeHighCostLastResort: z.boolean().default(false),
    recommendationCount: z.number().int().min(3).max(5).default(5),
  })
  .superRefine((profile, context) => {
    if (
      profile.ownershipAttributes.length > 0 &&
      !profile.demographicsConsent
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["demographicsConsent"],
        message:
          "Consent is required before voluntary ownership attributes are used for opportunity discovery",
      });
    }
    if (
      profile.ownershipAttributes.includes("prefer_not_to_say") &&
      profile.ownershipAttributes.length > 1
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["ownershipAttributes"],
        message: "Prefer not to say cannot be combined with other attributes",
      });
    }
  });

export type FinancingPathId = (typeof financingPathIds)[number];
export type FinancingPurpose = (typeof financingPurposeValues)[number];
export type FinancingProfileInput = z.infer<typeof financingProfileSchema>;

export interface FinancingSource {
  title: string;
  authority: string;
  url: string;
  reviewedAt: string;
  freshness: "reviewed" | "provider_quote_required";
}

export interface FinancingScoreBreakdown {
  eligibility: number;
  affordability: number;
  cost: number;
  purpose: number;
  speed: number;
  preferences: number;
  weights: {
    eligibility: 30;
    affordability: 25;
    cost: 15;
    purpose: 10;
    speed: 10;
    preferences: 10;
  };
}

export interface FinancingAmountRange {
  minimum: number;
  maximum: number;
  basis: string;
}

export interface FinancingCostEstimate {
  kind:
    | "none"
    | "apr_range"
    | "provider_quote"
    | "revenue_share"
    | "equity_dilution"
    | "factor_rate";
  label: string;
  minimumApr?: number;
  maximumApr?: number;
  verified: boolean;
}

export interface FinancingPaymentEstimate {
  status:
    | "not_applicable"
    | "estimated_range"
    | "principal_only_floor"
    | "quote_required";
  monthlyMinimum?: number;
  monthlyMaximum?: number;
  totalRepaymentMinimum?: number;
  totalRepaymentMaximum?: number;
  assumptions: string[];
}

export interface FinancingRecommendation {
  pathId: FinancingPathId;
  hierarchyRank: number;
  rank: number;
  name: string;
  fitScore: number;
  scoreMeaning: "relative_match_not_approval_probability";
  scoreBreakdown: FinancingScoreBreakdown;
  recommendedAmount: FinancingAmountRange;
  fundingPurpose: string;
  estimatedCost: FinancingCostEstimate;
  paymentEstimate: FinancingPaymentEstimate;
  typicalSpeed: string;
  eligibilityMet: string[];
  readinessGaps: string[];
  riskWarnings: string[];
  nextActions: string[];
  sources: FinancingSource[];
  sponsored: false;
  lastResort: boolean;
}

export interface FinancingDocumentChecklistItem {
  id: string;
  label: string;
  category: "identity" | "business" | "financial" | "purpose" | "collateral";
  status: "ready" | "needed" | "conditional";
  reason: string;
  applicablePaths: FinancingPathId[];
}

export interface FinancingReadinessReport {
  score: number;
  band: "early" | "developing" | "ready" | "strong";
  completedChecks: number;
  totalChecks: number;
  gaps: string[];
  actions: string[];
  plan: {
    days30: string[];
    days60: string[];
    days90: string[];
  };
  documentChecklist: FinancingDocumentChecklistItem[];
}

export interface BlendedFinancingComponent {
  pathId: FinancingPathId;
  targetAmount: number;
  contingent: boolean;
  explanation: string;
}

export interface BlendedFinancingStrategy {
  recommended: boolean;
  components: BlendedFinancingComponent[];
  totalTarget: number;
  cautions: string[];
}

export interface FinancingOpportunityDiscoveryPlan {
  matchStatus: "search_plan_not_verified_matches";
  filters: {
    state: string;
    industry: string;
    purpose: FinancingPurpose;
    voluntaryOwnershipAttributes: string[];
    certifications: string[];
  };
  searches: Array<{
    category: "grant" | "cdfi" | "sba_local_assistance";
    title: string;
    url: string;
    instructions: string[];
    source: FinancingSource;
  }>;
  disclosure: string;
}

export interface FinancingRecommendationBundle {
  engineVersion: string;
  generatedAt: string;
  profileFingerprint: string;
  recommendations: FinancingRecommendation[];
  excludedPaths: Array<{
    pathId: FinancingPathId;
    reason: string;
  }>;
  readiness: FinancingReadinessReport;
  blendedStrategy: BlendedFinancingStrategy;
  opportunityDiscovery: FinancingOpportunityDiscoveryPlan;
  disclosures: string[];
}

export interface FinancingRecommendationRun {
  id: string;
  generatedAt: string;
  profileFingerprint: string;
  bundle: FinancingRecommendationBundle;
}

export interface SavedFinancingRecommendation {
  id: string;
  pathId: FinancingPathId;
  recommendation: FinancingRecommendation;
  notes: string | null;
  status: "saved" | "preparing" | "applied" | "closed";
  createdAt: string;
  updatedAt: string;
}

export interface FinancingAlert {
  id: string;
  savedRecommendationId: string | null;
  title: string;
  dueAt: string;
  status: "active" | "completed" | "dismissed";
  createdAt: string;
  updatedAt: string;
}

export interface FinancingWorkspace {
  version: 1;
  profile: FinancingProfileInput | null;
  runs: FinancingRecommendationRun[];
  savedRecommendations: SavedFinancingRecommendation[];
  alerts: FinancingAlert[];
}

export const amortizingLoanCalculationSchema = z.object({
  calculationType: z.literal("amortizing"),
  principal: z.number().finite().positive().max(100_000_000),
  annualPercentageRate: z.number().finite().min(0).max(100),
  termMonths: z.number().int().min(1).max(600),
});

export const factorRateCalculationSchema = z.object({
  calculationType: z.literal("factor_rate"),
  advanceAmount: z.number().finite().positive().max(100_000_000),
  factorRate: z.number().finite().gt(1).max(5),
  estimatedTermDays: z.number().int().min(1).max(3_650),
});

export const financingCalculationSchema = z.discriminatedUnion(
  "calculationType",
  [amortizingLoanCalculationSchema, factorRateCalculationSchema],
);

export type FinancingCalculationInput = z.infer<
  typeof financingCalculationSchema
>;

export type FinancingCalculationResult =
  | {
      calculationType: "amortizing";
      monthlyPayment: number;
      totalRepayment: number;
      totalFinancingCost: number;
      annualPercentageRate: number;
      termMonths: number;
    }
  | {
      calculationType: "factor_rate";
      totalRepayment: number;
      totalFinancingCost: number;
      estimatedDailyPayment: number;
      simpleAnnualizedCostPercentage: number;
      warning: string;
    };

export interface FinancingApplicationPackage {
  generatedAt: string;
  profileSummary: {
    fundingAmount: number;
    intendedUse: FinancingPurpose;
    industry: string;
    state: string;
    businessStage: string;
  };
  selectedPaths: FinancingPathId[];
  useOfFundsStatement: string;
  checklist: FinancingDocumentChecklistItem[];
  questionsForProvider: string[];
  readinessPlan: FinancingReadinessReport["plan"];
  disclaimer: string;
}
