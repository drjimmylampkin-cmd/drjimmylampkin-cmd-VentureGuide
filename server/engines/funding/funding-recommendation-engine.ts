import { createHash } from "node:crypto";
import type {
  BlendedFinancingStrategy,
  FinancingAmountRange,
  FinancingApplicationPackage,
  FinancingCostEstimate,
  FinancingDocumentChecklistItem,
  FinancingPathId,
  FinancingPaymentEstimate,
  FinancingProfileInput,
  FinancingOpportunityDiscoveryPlan,
  FinancingReadinessReport,
  FinancingRecommendation,
  FinancingRecommendationBundle,
  FinancingScoreBreakdown,
  FinancingSource,
} from "@shared/financing";
import { calculateFinancingCost } from "./financing-calculator";

export const FINANCING_ENGINE_VERSION = "financing-rules-1.0.0";
const SOURCE_REVIEW_DATE = "2026-07-29";

const WEIGHTS = {
  eligibility: 30,
  affordability: 25,
  cost: 15,
  purpose: 10,
  speed: 10,
  preferences: 10,
} as const;

interface FinancingPathDefinition {
  id: FinancingPathId;
  hierarchyRank: number;
  name: string;
  debtLike: boolean;
  maxTermMonths?: number;
  speedLevel: 1 | 2 | 3 | 4 | 5;
  costScore: number;
  purposeMatches: FinancingProfileInput["intendedUse"][];
  sources: FinancingSource[];
}

function reviewedSource(
  title: string,
  authority: string,
  url: string,
): FinancingSource {
  return {
    title,
    authority,
    url,
    reviewedAt: SOURCE_REVIEW_DATE,
    freshness: "reviewed",
  };
}

const SBA_LOANS = reviewedSource(
  "SBA loan programs",
  "U.S. Small Business Administration",
  "https://www.sba.gov/funding-programs/loans",
);
const SBA_MICROLOANS = reviewedSource(
  "SBA Microloans",
  "U.S. Small Business Administration",
  "https://www.sba.gov/funding-programs/loans/microloans",
);
const SBA_7A = reviewedSource(
  "SBA 7(a) loans",
  "U.S. Small Business Administration",
  "https://www.sba.gov/funding-programs/loans/7a-loans",
);
const SBA_504 = reviewedSource(
  "SBA 504 loans",
  "U.S. Small Business Administration",
  "https://www.sba.gov/funding-programs/loans/504-loans",
);
const GRANTS = reviewedSource(
  "Grant eligibility",
  "Grants.gov",
  "https://grants.gov/learn-grants/grant-eligibility.html",
);
const CDFI = reviewedSource(
  "Certified CDFIs",
  "U.S. Department of the Treasury CDFI Fund",
  "https://www.cdfifund.gov/programs-training/certification/cdfi",
);
const SBA_LOCAL_ASSISTANCE = reviewedSource(
  "SBA local assistance",
  "U.S. Small Business Administration",
  "https://www.sba.gov/local-assistance",
);
const SEC_CROWDFUNDING = reviewedSource(
  "Regulation Crowdfunding",
  "U.S. Securities and Exchange Commission",
  "https://www.sec.gov/resources-small-businesses/exempt-offerings/regulation-crowdfunding",
);
const FTC_MCA = reviewedSource(
  "Merchant cash advance enforcement warning",
  "Federal Trade Commission",
  "https://www.ftc.gov/news-events/news/press-releases/2024/02/court-enters-203-million-judgment-ftc-case-against-merchant-cash-advance-operator-jonathan-braun",
);

const PATHS: FinancingPathDefinition[] = [
  {
    id: "owner_bootstrap",
    hierarchyRank: 1,
    name: "Owner funding and bootstrapping",
    debtLike: false,
    speedLevel: 1,
    costScore: 100,
    purposeMatches: [
      "startup_costs",
      "working_capital",
      "inventory",
      "marketing_growth",
      "research_development",
      "other",
    ],
    sources: [
      reviewedSource(
        "Fund your business",
        "U.S. Small Business Administration",
        "https://www.sba.gov/business-guide/plan-your-business/fund-your-business",
      ),
    ],
  },
  {
    id: "grants_non_dilutive",
    hierarchyRank: 2,
    name: "Grants and other non-dilutive funding",
    debtLike: false,
    speedLevel: 5,
    costScore: 100,
    purposeMatches: [
      "research_development",
      "startup_costs",
      "equipment",
      "marketing_growth",
      "other",
    ],
    sources: [GRANTS],
  },
  {
    id: "cdfi_microloan",
    hierarchyRank: 3,
    name: "CDFI and microloan financing",
    debtLike: true,
    maxTermMonths: 84,
    speedLevel: 3,
    costScore: 82,
    purposeMatches: [
      "startup_costs",
      "working_capital",
      "equipment",
      "inventory",
      "marketing_growth",
      "other",
    ],
    sources: [CDFI, SBA_MICROLOANS],
  },
  {
    id: "sba_backed",
    hierarchyRank: 4,
    name: "SBA-backed financing",
    debtLike: true,
    maxTermMonths: 300,
    speedLevel: 4,
    costScore: 85,
    purposeMatches: [
      "working_capital",
      "equipment",
      "inventory",
      "real_estate",
      "business_acquisition",
      "contract_fulfillment",
      "refinance",
      "startup_costs",
    ],
    sources: [SBA_LOANS, SBA_7A, SBA_504],
  },
  {
    id: "bank_credit_union",
    hierarchyRank: 5,
    name: "Bank or credit-union financing",
    debtLike: true,
    maxTermMonths: 120,
    speedLevel: 3,
    costScore: 75,
    purposeMatches: [
      "working_capital",
      "equipment",
      "inventory",
      "real_estate",
      "business_acquisition",
      "refinance",
    ],
    sources: [SBA_LOANS],
  },
  {
    id: "business_line_of_credit",
    hierarchyRank: 6,
    name: "Business line of credit",
    debtLike: true,
    maxTermMonths: 60,
    speedLevel: 2,
    costScore: 65,
    purposeMatches: [
      "working_capital",
      "inventory",
      "contract_fulfillment",
      "marketing_growth",
    ],
    sources: [SBA_7A],
  },
  {
    id: "equipment_invoice_financing",
    hierarchyRank: 7,
    name: "Equipment or invoice financing",
    debtLike: true,
    maxTermMonths: 120,
    speedLevel: 2,
    costScore: 60,
    purposeMatches: [
      "equipment",
      "contract_fulfillment",
      "working_capital",
      "inventory",
      "real_estate",
    ],
    sources: [SBA_7A, SBA_504],
  },
  {
    id: "revenue_based",
    hierarchyRank: 8,
    name: "Revenue-based financing",
    debtLike: true,
    maxTermMonths: 36,
    speedLevel: 2,
    costScore: 42,
    purposeMatches: [
      "working_capital",
      "inventory",
      "marketing_growth",
      "contract_fulfillment",
    ],
    sources: [
      {
        ...FTC_MCA,
        freshness: "provider_quote_required",
      },
    ],
  },
  {
    id: "crowdfunding_equity",
    hierarchyRank: 9,
    name: "Crowdfunding or equity investment",
    debtLike: false,
    speedLevel: 5,
    costScore: 50,
    purposeMatches: [
      "startup_costs",
      "research_development",
      "marketing_growth",
      "business_acquisition",
      "other",
    ],
    sources: [SEC_CROWDFUNDING],
  },
  {
    id: "high_cost_short_term",
    hierarchyRank: 10,
    name: "High-cost short-term financing",
    debtLike: true,
    maxTermMonths: 18,
    speedLevel: 1,
    costScore: 5,
    purposeMatches: ["working_capital", "contract_fulfillment", "inventory"],
    sources: [
      {
        ...FTC_MCA,
        freshness: "provider_quote_required",
      },
    ],
  },
];

function clamp(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function money(value: number): number {
  return Math.max(0, Math.round(value));
}

export function fingerprintFinancingProfile(
  profile: FinancingProfileInput,
): string {
  return createHash("sha256").update(JSON.stringify(profile)).digest("hex");
}

function annualRevenue(profile: FinancingProfileInput): number {
  return Math.max(profile.annualRevenue, profile.monthlyRevenue * 12);
}

function creditStrength(profile: FinancingProfileInput): number {
  return {
    unknown: 45,
    below_600: 25,
    "600_649": 50,
    "650_699": 68,
    "700_749": 85,
    "750_plus": 100,
  }[profile.creditBand];
}

function planningTermMonths(
  path: FinancingPathDefinition,
  profile: FinancingProfileInput,
): number {
  if (path.id === "sba_backed") {
    return profile.intendedUse === "real_estate" ? 300 : 120;
  }
  return path.maxTermMonths ?? 60;
}

function hardGate(
  path: FinancingPathDefinition,
  profile: FinancingProfileInput,
): string | null {
  switch (path.id) {
    case "owner_bootstrap":
      return profile.ownerContributionAvailable > 0
        ? null
        : "No owner contribution was identified.";
    case "bank_credit_union":
      return profile.monthsInBusiness < 6 && profile.monthlyRevenue === 0
        ? "Traditional bank financing is not a fit before operating history or revenue exists."
        : null;
    case "business_line_of_credit":
      if (profile.monthsInBusiness < 12) {
        return "A line of credit needs at least twelve months of operating history in this conservative model.";
      }
      if (profile.monthlyRevenue <= 0 || !profile.canProvideBankStatements) {
        return "A line of credit needs documented recurring business revenue.";
      }
      return null;
    case "equipment_invoice_financing":
      return profile.availableCollateralValue > 0 ||
        profile.outstandingInvoiceValue > 0 ||
        ["equipment", "real_estate", "inventory"].includes(profile.intendedUse)
        ? null
        : "No financeable equipment, receivables, inventory, or real-estate purpose was identified.";
    case "revenue_based":
      if (profile.monthsInBusiness < 6 || profile.monthlyRevenue <= 0) {
        return "Revenue-based financing needs operating history and recurring revenue.";
      }
      if (
        profile.revenuePredictability === "unknown" ||
        profile.revenuePredictability === "low"
      ) {
        return "Revenue is not predictable enough for a revenue-linked repayment structure.";
      }
      return null;
    case "crowdfunding_equity":
      return profile.equityWilling
        ? null
        : "The owner does not want to exchange equity for capital.";
    case "high_cost_short_term":
      if (!profile.includeHighCostLastResort) {
        return "The user did not explicitly opt in to last-resort short-term financing.";
      }
      if (
        profile.desiredFundingSpeed !== "within_7_days" &&
        profile.desiredFundingSpeed !== "within_14_days"
      ) {
        return "Last-resort short-term financing is hidden when the stated timeline allows safer alternatives.";
      }
      return profile.monthlyRevenue > 0
        ? null
        : "No revenue stream exists to support frequent short-term withdrawals.";
    default:
      return null;
  }
}

function eligibilityAssessment(
  path: FinancingPathDefinition,
  profile: FinancingProfileInput,
): {
  score: number;
  met: string[];
  gaps: string[];
} {
  if (path.id === "owner_bootstrap") {
    return {
      score: 100,
      met: ["Owner funds are available and do not require external underwriting."],
      gaps:
        profile.ownerContributionAvailable < profile.fundingAmount
          ? ["Owner funds do not cover the full stated need."]
          : [],
    };
  }

  let score = 48;
  const met: string[] = [];
  const gaps: string[] = [];

  if (profile.formationStatus === "formed") {
    score += 10;
    met.push("The business is legally formed.");
  } else {
    gaps.push("Complete business formation before most provider applications.");
  }

  if (profile.monthsInBusiness >= 24) {
    score += 12;
    met.push("At least two years of operating history is available.");
  } else if (profile.monthsInBusiness >= 12) {
    score += 8;
    met.push("At least one year of operating history is available.");
  } else if (profile.monthsInBusiness > 0) {
    score += 3;
    gaps.push("Limited operating history may narrow provider choices.");
  }

  if (profile.canDocumentIncome && profile.canProvideBankStatements) {
    score += 12;
    met.push("Revenue and bank activity can be documented.");
  } else {
    if (!profile.canDocumentIncome) {
      gaps.push("Prepare support for reported business revenue.");
    }
    if (!profile.canProvideBankStatements) {
      gaps.push("Gather recent business bank statements.");
    }
  }

  if (path.debtLike) {
    score += (creditStrength(profile) - 50) * 0.3;
    if (profile.creditBand === "unknown") {
      gaps.push("Select a broad owner credit band for a more precise debt fit.");
    } else if (
      profile.creditBand === "700_749" ||
      profile.creditBand === "750_plus"
    ) {
      met.push("The selected credit band supports stronger debt readiness.");
    } else if (profile.creditBand === "below_600") {
      gaps.push("The selected credit band may substantially narrow debt options.");
    }
    if (profile.adverseCreditEvents.length > 0) {
      score -= 18;
      gaps.push(
        "Recent bankruptcy, default, lien, or judgment information will require provider review.",
      );
    }
  }

  if (path.id === "grants_non_dilutive") {
    score = 58;
    if (
      profile.ownershipAttributes.length > 0 &&
      !profile.ownershipAttributes.includes("prefer_not_to_say")
    ) {
      // Voluntary ownership attributes never change ranking; they are only
      // echoed so the user can search set-aside opportunities themselves.
      met.push(
        "Voluntary ownership attributes are used only to broaden opportunity searches and do not affect this ranking.",
      );
    }
    if (profile.certifications.length > 0) {
      score += 8;
      met.push("Business certifications can support targeted opportunity searches.");
    }
    gaps.push(
      "Every opportunity must be checked against its current notice and deadline.",
    );
  }

  if (path.id === "cdfi_microloan") {
    score += profile.fundingAmount <= 50_000 ? 12 : 2;
    if (profile.fundingAmount <= 50_000) {
      met.push("The requested amount is within the SBA Microloan ceiling.");
    } else {
      gaps.push(
        "A microloan can cover only part of the request; broader CDFI products vary.",
      );
    }
  }

  if (path.id === "crowdfunding_equity") {
    score = 55;
    if (profile.hasBusinessPlan) {
      score += 12;
      met.push("A business plan is available for investor-facing preparation.");
    } else {
      gaps.push("Prepare an investor-ready business plan and use-of-funds narrative.");
    }
    if (profile.businessStage === "growth" || profile.businessStage === "established") {
      score += 10;
      met.push("The business stage supports a growth-capital narrative.");
    }
  }

  return { score: clamp(score), met, gaps };
}

function planningAmount(
  path: FinancingPathDefinition,
  profile: FinancingProfileInput,
): FinancingAmountRange {
  const need = profile.fundingAmount;
  let maximum = need;
  let basis =
    "Exploration ceiling based on the stated need; provider-specific review is still required.";

  switch (path.id) {
    case "owner_bootstrap":
      maximum = Math.min(need, profile.ownerContributionAvailable);
      basis = "Limited to owner funds reported as currently available.";
      break;
    case "grants_non_dilutive":
      maximum = need;
      basis =
        "Search target only. Do not reduce the financing gap until a current award is executed.";
      break;
    case "cdfi_microloan":
      maximum = Math.min(need, 50_000);
      basis =
        "Conservatively capped at the current SBA Microloan program ceiling; other CDFI products vary.";
      break;
    case "sba_backed":
      maximum = Math.min(
        need,
        profile.intendedUse === "equipment" ||
          profile.intendedUse === "real_estate"
          ? 5_500_000
          : 5_000_000,
      );
      basis =
        "Capped by the stated need and current SBA program ceilings; this is not an underwriting result.";
      break;
    case "bank_credit_union": {
      const capacity =
        profile.monthlyCashFlow > 0
          ? profile.monthlyCashFlow * 0.5 * (path.maxTermMonths ?? 120) * 0.75
          : annualRevenue(profile) * 0.1;
      maximum = Math.min(need, Math.max(0, capacity));
      basis =
        "Internal conservative planning cap based on reported cash flow or revenue, before interest and provider review.";
      break;
    }
    case "business_line_of_credit":
      maximum = Math.min(need, annualRevenue(profile) * 0.2);
      basis =
        "Internal planning cap of 20% of documented annualized revenue; provider formulas vary.";
      break;
    case "equipment_invoice_financing":
      maximum = Math.min(
        need,
        Math.max(
          profile.availableCollateralValue * 0.8,
          profile.outstandingInvoiceValue * 0.8,
        ),
      );
      if (
        maximum === 0 &&
        ["equipment", "real_estate", "inventory"].includes(profile.intendedUse)
      ) {
        maximum = need;
      }
      basis =
        "Limited to 80% of reported collateral or receivables when values are available; actual advance rates vary.";
      break;
    case "revenue_based":
      maximum = Math.min(need, annualRevenue(profile) * 0.15);
      basis =
        "Internal planning cap of 15% of annualized revenue; a verified provider quote is required.";
      break;
    case "crowdfunding_equity":
      maximum = Math.min(need, 5_000_000);
      basis =
        "Capped by the stated need and the current Regulation Crowdfunding aggregate ceiling.";
      break;
    case "high_cost_short_term":
      maximum = Math.min(need, profile.monthlyRevenue * 0.25);
      basis =
        "Strict internal last-resort cap of 25% of monthly revenue; no provider terms are assumed.";
      break;
  }

  maximum = money(maximum);
  const minimum =
    maximum === 0 ? 0 : money(Math.min(maximum, Math.max(500, maximum * 0.25)));
  return { minimum, maximum, basis };
}

function affordabilityScore(
  path: FinancingPathDefinition,
  profile: FinancingProfileInput,
  amount: FinancingAmountRange,
): number {
  if (path.id === "owner_bootstrap" || path.id === "grants_non_dilutive") {
    return 100;
  }
  if (path.id === "crowdfunding_equity") return 82;
  if (profile.monthlyCashFlow <= 0 || amount.maximum <= 0) return 15;

  const cashFlowCapacity = profile.monthlyCashFlow * 0.5;
  const statedCapacity =
    profile.preferredMonthlyPayment &&
    profile.preferredMonthlyPayment > 0
      ? Math.min(cashFlowCapacity, profile.preferredMonthlyPayment)
      : cashFlowCapacity;
  const principalOnlyFloor =
    amount.maximum / Math.max(1, planningTermMonths(path, profile));
  const ratio =
    statedCapacity > 0 ? principalOnlyFloor / statedCapacity : Infinity;

  let score =
    ratio <= 0.5
      ? 96
      : ratio <= 0.75
        ? 86
        : ratio <= 1
          ? 72
          : ratio <= 1.5
            ? 45
            : 20;
  const debtLoad =
    profile.monthlyRevenue > 0
      ? profile.existingMonthlyDebtPayments / profile.monthlyRevenue
      : 1;
  if (debtLoad > 0.25) score -= 15;
  if (!profile.profitable) score -= 10;
  return clamp(score);
}

function purposeScore(
  path: FinancingPathDefinition,
  profile: FinancingProfileInput,
): number {
  if (path.purposeMatches.includes(profile.intendedUse)) return 100;
  if (
    path.id === "grants_non_dilutive" ||
    path.id === "cdfi_microloan" ||
    path.id === "sba_backed"
  ) {
    return 62;
  }
  return 35;
}

function speedScore(
  path: FinancingPathDefinition,
  profile: FinancingProfileInput,
): number {
  const requestedLevel = {
    within_7_days: 1,
    within_14_days: 2,
    within_30_days: 3,
    within_90_days: 4,
    flexible: 5,
  }[profile.desiredFundingSpeed];
  if (profile.desiredFundingSpeed === "flexible") {
    return 100 - (path.speedLevel - 1) * 5;
  }
  if (path.speedLevel <= requestedLevel) {
    return path.speedLevel === requestedLevel ? 100 : 92;
  }
  return clamp(55 - (path.speedLevel - requestedLevel) * 15);
}

function preferenceScore(
  path: FinancingPathDefinition,
  profile: FinancingProfileInput,
): number {
  let score = 65;
  if (profile.preferredPaths.includes(path.id)) score += 25;
  if (
    path.debtLike &&
    !profile.personalGuaranteeWilling &&
    path.id !== "equipment_invoice_financing"
  ) {
    score -= 20;
  }
  if (
    path.id === "equipment_invoice_financing" &&
    (profile.availableCollateralValue > 0 ||
      profile.outstandingInvoiceValue > 0)
  ) {
    score += 20;
  }
  if (path.id === "crowdfunding_equity") {
    score += profile.equityWilling ? 25 : -50;
  }
  // Ownership demographics are deliberately absent from scoring: ranking a
  // credit-adjacent recommendation on protected attributes is not defensible
  // under ECOA/Regulation B even when the adjustment is upward.
  return clamp(score);
}

function estimatedCost(
  path: FinancingPathDefinition,
): FinancingCostEstimate {
  switch (path.id) {
    case "owner_bootstrap":
      return {
        kind: "none",
        label: "No borrowing cost; owner capital remains at risk.",
        verified: true,
      };
    case "grants_non_dilutive":
      return {
        kind: "none",
        label:
          "No repayment when an award is validly received and all award conditions are met.",
        verified: true,
      };
    case "cdfi_microloan":
      return {
        kind: "apr_range",
        label:
          "SBA reports a general 8%–13% range for its Microloan program; broader CDFI products vary.",
        minimumApr: 8,
        maximumApr: 13,
        verified: true,
      };
    case "revenue_based":
      return {
        kind: "revenue_share",
        label:
          "A verified quote must disclose the revenue share, payment frequency, fees, and total repayment.",
        verified: false,
      };
    case "crowdfunding_equity":
      return {
        kind: "equity_dilution",
        label:
          "No APR; economic cost is ownership dilution, offering expense, disclosure duties, and investor rights.",
        verified: false,
      };
    case "high_cost_short_term":
      return {
        kind: "factor_rate",
        label:
          "Do not compare a factor rate to APR. Require the funded amount, all fees, payment frequency, term, and total repayment.",
        verified: false,
      };
    default:
      return {
        kind: "provider_quote",
        label:
          "No unverified rate is shown. Enter a current written quote in the calculator before comparing costs.",
        verified: false,
      };
  }
}

function paymentEstimate(
  path: FinancingPathDefinition,
  amount: FinancingAmountRange,
  profile: FinancingProfileInput,
): FinancingPaymentEstimate {
  if (
    path.id === "owner_bootstrap" ||
    path.id === "grants_non_dilutive" ||
    path.id === "crowdfunding_equity"
  ) {
    return {
      status: "not_applicable",
      assumptions: ["This path does not use a scheduled amortizing payment."],
    };
  }
  if (amount.maximum <= 0) {
    return {
      status: "quote_required",
      assumptions: ["Complete the readiness gaps before estimating payments."],
    };
  }
  if (path.id === "cdfi_microloan") {
    const low = calculateFinancingCost({
      calculationType: "amortizing",
      principal: amount.maximum,
      annualPercentageRate: 8,
      termMonths: 84,
    });
    const high = calculateFinancingCost({
      calculationType: "amortizing",
      principal: amount.maximum,
      annualPercentageRate: 13,
      termMonths: 84,
    });
    if (
      low.calculationType === "amortizing" &&
      high.calculationType === "amortizing"
    ) {
      return {
        status: "estimated_range",
        monthlyMinimum: low.monthlyPayment,
        monthlyMaximum: high.monthlyPayment,
        totalRepaymentMinimum: low.totalRepayment,
        totalRepaymentMaximum: high.totalRepayment,
        assumptions: [
          "Uses the current SBA-reported general Microloan rate range.",
          "Uses the maximum seven-year term and excludes fees.",
          "The actual intermediary sets the rate and term.",
        ],
      };
    }
  }
  if (
    path.id === "business_line_of_credit" ||
    path.id === "equipment_invoice_financing" ||
    path.id === "revenue_based" ||
    path.id === "high_cost_short_term"
  ) {
    return {
      status: "quote_required",
      assumptions: [
        "A written quote with payment amount, frequency, fees, and total repayment is required.",
      ],
    };
  }
  const term = planningTermMonths(path, profile);
  const floor = Math.round((amount.maximum / term) * 100) / 100;
  return {
    status: "principal_only_floor",
    monthlyMinimum: floor,
    totalRepaymentMinimum: amount.maximum,
    assumptions: [
      `Principal-only floor over ${term} months.`,
      "Interest, fees, and a shorter term will increase the actual payment.",
    ],
  };
}

function typicalSpeed(path: FinancingPathDefinition): string {
  return {
    owner_bootstrap: "Available once the owner transfers committed funds.",
    grants_non_dilutive:
      "Opportunity-specific and generally unsuitable for an immediate cash need.",
    cdfi_microloan:
      "Varies by intermediary; allow time for documents and counseling requirements.",
    sba_backed:
      "Varies by lender and program; a complete package is essential.",
    bank_credit_union:
      "Varies by institution, product, and completeness of financial records.",
    business_line_of_credit:
      "Varies by institution; existing customers with current records may move faster.",
    equipment_invoice_financing:
      "Varies by asset, invoice verification, valuation, and provider.",
    revenue_based:
      "Often marketed as fast, but speed must not replace a full cost review.",
    crowdfunding_equity:
      "Requires preparation, disclosures, campaign execution, and investor response.",
    high_cost_short_term:
      "Potentially fast, but displayed only as an explicitly requested last resort.",
  }[path.id];
}

function fundingPurpose(
  path: FinancingPathDefinition,
  profile: FinancingProfileInput,
): string {
  const purpose = profile.intendedUse.replaceAll("_", " ");
  return path.purposeMatches.includes(profile.intendedUse)
    ? `${path.name} aligns with the stated ${purpose} use.`
    : `${path.name} may cover part of the need, but the stated ${purpose} use is not its strongest fit.`;
}

function riskWarnings(
  path: FinancingPathDefinition,
  profile: FinancingProfileInput,
): string[] {
  const warnings: string[] = [];
  if (path.id === "owner_bootstrap") {
    warnings.push(
      "Owner capital remains at risk; preserve personal and business operating reserves.",
    );
  }
  if (path.debtLike) {
    warnings.push(
      "Repayment must be supported by business cash flow; missed payments can damage business and owner credit.",
    );
    if (profile.personalGuaranteeWilling) {
      warnings.push(
        "A provider may request a personal guarantee; review the exact scope before signing.",
      );
    } else {
      warnings.push(
        "The preference against a personal guarantee may narrow available debt products.",
      );
    }
  }
  if (path.id === "grants_non_dilutive") {
    warnings.push(
      "Eligibility, allowable costs, reporting duties, and deadlines are opportunity-specific.",
    );
  }
  if (path.id === "equipment_invoice_financing") {
    warnings.push(
      "The financed asset, receivable, or related proceeds may secure the obligation.",
    );
  }
  if (path.id === "revenue_based") {
    warnings.push(
      "Revenue-linked withdrawals can compress operating cash during slower periods.",
    );
  }
  if (path.id === "crowdfunding_equity") {
    warnings.push(
      "Equity financing can dilute ownership and create securities-law and reporting obligations.",
    );
  }
  if (path.id === "high_cost_short_term") {
    warnings.unshift(
      "LAST RESORT: require a written total-repayment figure and compare it with every safer path first.",
      "Frequent automatic withdrawals and renewals can create severe cash-flow pressure.",
    );
  }
  return warnings;
}

function nextActions(
  path: FinancingPathDefinition,
  profile: FinancingProfileInput,
): string[] {
  const common = [
    "Verify current eligibility and terms directly with the authoritative program or provider.",
    "Compare total repayment, fees, collateral, guarantee, and default provisions before applying.",
  ];
  switch (path.id) {
    case "owner_bootstrap":
      return [
        "Document the contribution as equity or an owner loan with accounting guidance.",
        "Keep a minimum operating reserve rather than committing every available dollar.",
      ];
    case "grants_non_dilutive":
      return [
        "Search current notices by industry, state, purpose, and voluntary ownership qualifications.",
        "Build a deadline calendar and confirm applicant eligibility before drafting.",
        ...common,
      ];
    case "cdfi_microloan":
      return [
        "Find currently certified CDFIs and SBA program microlenders serving the business location.",
        "Prepare a use-of-funds schedule and ask about technical-assistance requirements.",
        ...common,
      ];
    case "sba_backed":
      return [
        "Match the use of funds to 7(a), 504, Microloan, or working-capital program rules.",
        "Prepare financial statements, tax returns, projections, and owner information.",
        ...common,
      ];
    case "bank_credit_union":
      return [
        "Start with institutions holding the business deposit relationship.",
        "Request a written term sheet and enter its APR and term in the comparison calculator.",
        ...common,
      ];
    case "business_line_of_credit":
      return [
        "Document the recurring working-capital cycle and requested draw pattern.",
        "Compare unused-line fees, draw fees, renewal terms, and variable-rate provisions.",
        ...common,
      ];
    case "equipment_invoice_financing":
      return [
        "Prepare asset quotes, invoice aging, customer concentration, and lien information.",
        "Compare advance rate, reserve, recourse, valuation, and early-payoff terms.",
        ...common,
      ];
    case "revenue_based":
      return [
        "Model the payment against a slow-revenue month before requesting a quote.",
        "Require the revenue share, payment cap, fees, term, and total repayment in writing.",
        ...common,
      ];
    case "crowdfunding_equity":
      return [
        "Confirm the offering exemption and use an appropriately registered intermediary where required.",
        "Prepare financial disclosures, ownership terms, use of funds, and ongoing reporting responsibilities.",
        ...common,
      ];
    case "high_cost_short_term":
      return [
        "Pause and compare the written total repayment with CDFI, SBA, bank, and owner-capital alternatives.",
        "Have qualified legal and accounting professionals review automatic-withdrawal and default provisions.",
        "Do not renew or stack obligations to cover an existing payment.",
      ];
  }
}

function scoreBreakdown(
  path: FinancingPathDefinition,
  profile: FinancingProfileInput,
  eligibility: number,
  amount: FinancingAmountRange,
): FinancingScoreBreakdown {
  return {
    eligibility,
    affordability: affordabilityScore(path, profile, amount),
    cost: path.costScore,
    purpose: purposeScore(path, profile),
    speed: speedScore(path, profile),
    preferences: preferenceScore(path, profile),
    weights: WEIGHTS,
  };
}

function weightedScore(breakdown: FinancingScoreBreakdown): number {
  return clamp(
    breakdown.eligibility * 0.3 +
      breakdown.affordability * 0.25 +
      breakdown.cost * 0.15 +
      breakdown.purpose * 0.1 +
      breakdown.speed * 0.1 +
      breakdown.preferences * 0.1,
  );
}

export function buildDocumentChecklist(
  profile: FinancingProfileInput,
): FinancingDocumentChecklistItem[] {
  const allDebt: FinancingPathId[] = [
    "cdfi_microloan",
    "sba_backed",
    "bank_credit_union",
    "business_line_of_credit",
    "equipment_invoice_financing",
    "revenue_based",
    "high_cost_short_term",
  ];
  return [
    {
      id: "formation",
      label: "Formation and ownership records",
      category: "business",
      status: profile.formationStatus === "formed" ? "ready" : "needed",
      reason:
        profile.formationStatus === "formed"
          ? "Business formation is reported complete."
          : "Most external providers require a formed legal business.",
      applicablePaths: [...allDebt, "crowdfunding_equity"],
    },
    {
      id: "use_of_funds",
      label: "Detailed use-of-funds schedule",
      category: "purpose",
      status: profile.intendedUseDetails.length >= 20 ? "ready" : "needed",
      reason:
        profile.intendedUseDetails.length >= 20
          ? "A detailed use-of-funds narrative is available."
          : "Explain amounts, vendors, timing, and expected business impact.",
      applicablePaths: [
        "grants_non_dilutive",
        ...allDebt,
        "crowdfunding_equity",
      ],
    },
    {
      id: "bank_statements",
      label: "Recent business bank statements",
      category: "financial",
      status: profile.canProvideBankStatements ? "ready" : "needed",
      reason: "Supports cash-flow and deposit verification.",
      applicablePaths: allDebt,
    },
    {
      id: "income_support",
      label: "Revenue support and customer records",
      category: "financial",
      status: profile.canDocumentIncome ? "ready" : "needed",
      reason: "Supports reported revenue and repayment capacity.",
      applicablePaths: allDebt,
    },
    {
      id: "financial_statements",
      label: "Profit-and-loss statement and balance sheet",
      category: "financial",
      status: profile.hasFinancialStatements ? "ready" : "needed",
      reason: "Used to evaluate performance, liquidity, and existing debt.",
      applicablePaths: [...allDebt, "crowdfunding_equity"],
    },
    {
      id: "tax_returns",
      label: "Business and requested owner tax returns",
      category: "financial",
      status: profile.hasTaxReturns ? "ready" : "conditional",
      reason: "Requirements vary by provider, amount, and time in business.",
      applicablePaths: [
        "sba_backed",
        "bank_credit_union",
        "business_line_of_credit",
        "crowdfunding_equity",
      ],
    },
    {
      id: "business_plan",
      label: "Business plan and financial projections",
      category: "business",
      status: profile.hasBusinessPlan ? "ready" : "needed",
      reason: "Especially important for startups, grants, and investor capital.",
      applicablePaths: [
        "grants_non_dilutive",
        "cdfi_microloan",
        "sba_backed",
        "crowdfunding_equity",
      ],
    },
    {
      id: "ar_aging",
      label: "Accounts-receivable aging",
      category: "collateral",
      status: profile.hasAccountsReceivableAging
        ? "ready"
        : profile.outstandingInvoiceValue > 0
          ? "needed"
          : "conditional",
      reason: "Required when receivables support an advance or credit line.",
      applicablePaths: [
        "business_line_of_credit",
        "equipment_invoice_financing",
      ],
    },
    {
      id: "collateral",
      label: "Collateral ownership, valuation, and lien records",
      category: "collateral",
      status: profile.hasCollateralDocumentation
        ? "ready"
        : profile.availableCollateralValue > 0
          ? "needed"
          : "conditional",
      reason: "Required when assets secure the obligation.",
      applicablePaths: [
        "cdfi_microloan",
        "sba_backed",
        "bank_credit_union",
        "equipment_invoice_financing",
      ],
    },
  ];
}

export function buildReadinessReport(
  profile: FinancingProfileInput,
): FinancingReadinessReport {
  const checks = [
    profile.formationStatus === "formed",
    profile.fundingAmount > 0,
    profile.intendedUseDetails.length >= 20,
    profile.monthsInBusiness > 0 || profile.businessStage === "idea",
    profile.canDocumentIncome,
    profile.canProvideBankStatements,
    profile.hasFinancialStatements,
    profile.hasBusinessPlan,
    profile.monthlyCashFlow > 0,
    profile.creditBand !== "unknown",
    profile.adverseCreditEvents.length === 0,
    profile.hasTaxReturns,
  ];
  const completedChecks = checks.filter(Boolean).length;
  const score = Math.round((completedChecks / checks.length) * 100);
  const band =
    score >= 85
      ? "strong"
      : score >= 70
        ? "ready"
        : score >= 45
          ? "developing"
          : "early";
  const checklist = buildDocumentChecklist(profile);
  const needed = checklist.filter((item) => item.status === "needed");
  const gaps = needed.map((item) => item.reason);
  if (profile.monthlyCashFlow <= 0) {
    gaps.push("Current cash flow does not show additional debt-service capacity.");
  }
  if (profile.creditBand === "unknown") {
    gaps.push("A broad credit band is needed for more useful debt screening.");
  }

  const days30 = [
    "Finalize the exact amount and line-item use-of-funds schedule.",
  ];
  if (profile.formationStatus !== "formed") {
    days30.push("Complete formation and reconcile legal name, address, and ownership records.");
  }
  if (!profile.canProvideBankStatements || !profile.canDocumentIncome) {
    days30.push("Gather recent business bank statements and support for reported revenue.");
  }
  if (profile.creditBand === "unknown") {
    days30.push("Review owner credit information and select a broad credit band; an exact score is not required here.");
  }
  if (profile.existingMonthlyDebtPayments > 0) {
    days30.push("Create a current debt schedule with balances, payments, rates, and maturity dates.");
  }

  const days60 = [];
  if (!profile.hasFinancialStatements) {
    days60.push("Complete a current profit-and-loss statement and balance sheet.");
  }
  if (!profile.hasBusinessPlan) {
    days60.push("Finish the business plan, twelve-month projections, and repayment narrative.");
  }
  if (!profile.hasTaxReturns) {
    days60.push("Identify which business and owner tax returns each target path currently requires.");
  }
  if (profile.monthlyCashFlow <= 0) {
    days60.push("Build a weekly cash-flow plan and address the documented shortfall before adding debt.");
  }
  if (profile.adverseCreditEvents.length > 0) {
    days60.push("Prepare dates, balances, resolutions, and supporting records for reported adverse credit events.");
  }
  days60.push("Compare current official programs and written provider terms using total repayment.");

  const days90 = [
    "Submit only complete applications that match current, verified requirements.",
    "Track grant deadlines, provider follow-ups, requested documents, and written terms.",
    "Re-run VentureGuide recommendations when revenue, cash flow, credit band, or the funding need changes.",
  ];
  const actions = [...days30, ...days60].slice(0, 6);
  return {
    score,
    band,
    completedChecks,
    totalChecks: checks.length,
    gaps: [...new Set(gaps)],
    actions: [...new Set(actions)],
    plan: {
      days30,
      days60,
      days90,
    },
    documentChecklist: checklist,
  };
}

export function buildOpportunityDiscoveryPlan(
  profile: FinancingProfileInput,
): FinancingOpportunityDiscoveryPlan {
  const voluntaryOwnershipAttributes =
    profile.demographicsConsent &&
    !profile.ownershipAttributes.includes("prefer_not_to_say")
      ? profile.ownershipAttributes
      : [];
  const filters = {
    state: profile.state,
    industry: profile.industry,
    purpose: profile.intendedUse,
    voluntaryOwnershipAttributes,
    certifications: profile.certifications,
  };
  return {
    matchStatus: "search_plan_not_verified_matches",
    filters,
    searches: [
      {
        category: "grant",
        title: "Search current grant opportunities",
        url: "https://grants.gov/search-grants",
        instructions: [
          `Filter for opportunities serving ${profile.state} and the ${profile.industry} industry.`,
          `Check whether ${profile.intendedUse.replaceAll("_", " ")} is an allowable use before drafting.`,
          ...(voluntaryOwnershipAttributes.length > 0
            ? [
                `Voluntarily test these opportunity filters when offered: ${voluntaryOwnershipAttributes.join(", ")}.`,
              ]
            : []),
          "Verify the applicant type, deadline, cost sharing, allowable costs, and reporting duties in the current notice.",
        ],
        source: GRANTS,
      },
      {
        category: "cdfi",
        title: "Find certified CDFIs serving the business",
        url: CDFI.url,
        instructions: [
          `Start with certified organizations that serve ${profile.state}.`,
          `Ask whether they support ${profile.businessStage.replaceAll("_", " ")} businesses and requests near $${profile.fundingAmount.toLocaleString("en-US")}.`,
          "Confirm service area, product availability, current terms, technical assistance, and document requirements directly.",
        ],
        source: CDFI,
      },
      {
        category: "sba_local_assistance",
        title: "Use SBA local assistance to prepare and compare",
        url: SBA_LOCAL_ASSISTANCE.url,
        instructions: [
          `Locate an SBA resource partner serving ${profile.state}.`,
          "Request help reviewing the use-of-funds schedule, projections, and lender-ready documents.",
          "Ask for current local microlender and SBA lending resources without treating a referral as a financing decision.",
        ],
        source: SBA_LOCAL_ASSISTANCE,
      },
    ],
    disclosure:
      "These are authoritative search starting points and profile-based filters, not verified open opportunities or provider matches. Check every program at the time of use.",
  };
}

function buildBlendedStrategy(
  profile: FinancingProfileInput,
  recommendations: FinancingRecommendation[],
): BlendedFinancingStrategy {
  let remaining = profile.fundingAmount;
  const components: BlendedFinancingStrategy["components"] = [];

  if (profile.ownerContributionAvailable > 0) {
    const ownerTarget = money(
      Math.min(
        profile.ownerContributionAvailable,
        profile.fundingAmount * 0.2,
      ),
    );
    if (ownerTarget > 0) {
      components.push({
        pathId: "owner_bootstrap",
        targetAmount: ownerTarget,
        contingent: false,
        explanation:
          "A limited owner contribution can demonstrate commitment without exhausting operating reserves.",
      });
      remaining -= ownerTarget;
    }
  }

  if (
    remaining > 0 &&
    recommendations.some((item) => item.pathId === "grants_non_dilutive")
  ) {
    const grantSearchTarget = money(
      Math.min(remaining, profile.fundingAmount * 0.2),
    );
    components.push({
      pathId: "grants_non_dilutive",
      targetAmount: grantSearchTarget,
      contingent: true,
      explanation:
        "This is a planned allocation only. If no award is executed, this portion remains unfunded and the debt target must be recalculated.",
    });
    remaining -= grantSearchTarget;
  }

  const debtPath = recommendations.find(
    (item) =>
      ![
        "owner_bootstrap",
        "grants_non_dilutive",
        "crowdfunding_equity",
        "high_cost_short_term",
      ].includes(item.pathId) && item.recommendedAmount.maximum > 0,
  );
  if (remaining > 0 && debtPath) {
    components.push({
      pathId: debtPath.pathId,
      targetAmount: money(
        Math.min(remaining, debtPath.recommendedAmount.maximum),
      ),
      contingent: true,
      explanation:
        "Use the highest-ranked repayable path only for the documented gap and only after written terms pass affordability review.",
    });
  }

  return {
    recommended: components.length >= 2,
    components,
    totalTarget: money(
      components.reduce((sum, component) => sum + component.targetAmount, 0),
    ),
    cautions: [
      "Do not count a grant, loan, or investment until a binding agreement is executed.",
      "Preserve an operating reserve and avoid stacking short-term obligations.",
      "Recalculate affordability using the actual written rate, fees, term, and payment frequency.",
    ],
  };
}

export function generateFinancingRecommendations(
  profile: FinancingProfileInput,
  options: { now?: Date } = {},
): FinancingRecommendationBundle {
  const excludedPaths: FinancingRecommendationBundle["excludedPaths"] = [];
  const candidates: FinancingRecommendation[] = [];

  for (const path of PATHS) {
    const excludedReason = hardGate(path, profile);
    if (excludedReason) {
      excludedPaths.push({ pathId: path.id, reason: excludedReason });
      continue;
    }

    const eligibility = eligibilityAssessment(path, profile);
    const amount = planningAmount(path, profile);
    const breakdown = scoreBreakdown(
      path,
      profile,
      eligibility.score,
      amount,
    );
    candidates.push({
      pathId: path.id,
      hierarchyRank: path.hierarchyRank,
      rank: 0,
      name: path.name,
      fitScore: weightedScore(breakdown),
      scoreMeaning: "relative_match_not_approval_probability",
      scoreBreakdown: breakdown,
      recommendedAmount: amount,
      fundingPurpose: fundingPurpose(path, profile),
      estimatedCost: estimatedCost(path),
      paymentEstimate: paymentEstimate(path, amount, profile),
      typicalSpeed: typicalSpeed(path),
      eligibilityMet: eligibility.met,
      readinessGaps: [...new Set(eligibility.gaps)],
      riskWarnings: riskWarnings(path, profile),
      nextActions: nextActions(path, profile),
      sources: path.sources,
      sponsored: false,
      lastResort: path.id === "high_cost_short_term",
    });
  }

  candidates.sort((left, right) => {
    if (left.lastResort !== right.lastResort) return left.lastResort ? 1 : -1;
    if (right.fitScore !== left.fitScore) return right.fitScore - left.fitScore;
    return left.hierarchyRank - right.hierarchyRank;
  });

  const lastResort = candidates.find((item) => item.lastResort);
  const selectedCandidates = lastResort
    ? [
        ...candidates
          .filter((item) => !item.lastResort)
          .slice(0, profile.recommendationCount - 1),
        lastResort,
      ]
    : candidates.slice(0, profile.recommendationCount);
  const recommendations = selectedCandidates
    .map((item, index) => ({ ...item, rank: index + 1 }));
  const readiness = buildReadinessReport(profile);
  const generatedAt = (options.now ?? new Date()).toISOString();
  const profileFingerprint = fingerprintFinancingProfile(profile);

  return {
    engineVersion: FINANCING_ENGINE_VERSION,
    generatedAt,
    profileFingerprint,
    recommendations,
    excludedPaths,
    readiness,
    blendedStrategy: buildBlendedStrategy(profile, recommendations),
    opportunityDiscovery: buildOpportunityDiscoveryPlan(profile),
    disclosures: [
      "Fit scores are relative matches among modeled financing paths, not predictions of provider decisions.",
      "VentureGuide does not display an unverified APR, fee, deadline, lender, or award opportunity.",
      "Educational recommendations are separate from sponsored or affiliate provider listings.",
      "Rates, eligibility, terms, and program availability must be verified from the linked authoritative source or a current written provider quote.",
    ],
  };
}

export function buildFinancingApplicationPackage(
  profile: FinancingProfileInput,
  selectedPaths: FinancingPathId[],
  options: { now?: Date } = {},
): FinancingApplicationPackage {
  const readiness = buildReadinessReport(profile);
  const selected: FinancingPathId[] =
    selectedPaths.length > 0 ? selectedPaths : ["cdfi_microloan"];
  return {
    generatedAt: (options.now ?? new Date()).toISOString(),
    profileSummary: {
      fundingAmount: profile.fundingAmount,
      intendedUse: profile.intendedUse,
      industry: profile.industry,
      state: profile.state,
      businessStage: profile.businessStage,
    },
    selectedPaths: selected,
    useOfFundsStatement:
      profile.intendedUseDetails ||
      `The business is seeking $${profile.fundingAmount.toLocaleString("en-US")} for ${profile.intendedUse.replaceAll("_", " ")}. Add vendors, line items, timing, and expected business impact before submitting this package.`,
    checklist: readiness.documentChecklist.filter((item) =>
      item.applicablePaths.some((pathId) => selected.includes(pathId)),
    ),
    questionsForProvider: [
      "What is the exact funded amount after every fee?",
      "What are the APR or equivalent cost, payment amount, payment frequency, term, and total repayment?",
      "Is collateral or a personal guarantee required, and what assets or obligations are covered?",
      "Are there prepayment charges, unused-line fees, renewal fees, confessions of judgment, or automatic-debit provisions?",
      "Which eligibility conditions and documents remain outstanding?",
      "Is any compensation, referral fee, or affiliate relationship involved?",
    ],
    readinessPlan: readiness.plan,
    disclaimer:
      "This preparation package is educational and must be updated with current provider requirements before submission.",
  };
}
