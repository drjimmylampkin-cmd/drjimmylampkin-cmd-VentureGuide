export interface FundingEligibilityProfile {
  businessStage?: string | null;
  monthlyRevenue?: number | null;
  creditScoreRange?: string | null;
  fundingNeed?: number | null;
  preferredCategories?: string[];
}

export interface FundingEligibilityOption {
  id: number;
  name: string;
  category: string;
  description: string;
  features: string[];
}

export interface FundingEligibilityResult {
  optionId: number;
  score: number;
  reasons: string[];
  blockers: string[];
}

/**
 * Deterministic eligibility scoring that explains *why* a profile matches a
 * funding option. Returns both positive reasons and blockers so the result
 * is actionable rather than a single opaque number.
 */
export function scoreFundingEligibility(
  profile: FundingEligibilityProfile,
  option: FundingEligibilityOption,
): FundingEligibilityResult {
  let score = 50;
  const reasons: string[] = [];
  const blockers: string[] = [];

  if (profile.preferredCategories?.includes(option.category)) {
    score += 20;
    reasons.push(`Matches preferred category: ${option.category}.`);
  }

  const description =
    `${option.name} ${option.description} ${option.features.join(" ")}`.toLowerCase();

  if (description.includes("startup") && profile.businessStage === "idea") {
    score += 10;
    reasons.push("Suitable for early-stage or startup profile.");
  }

  if (description.includes("revenue") && !profile.monthlyRevenue) {
    score -= 15;
    blockers.push("This option may require revenue history.");
  }

  if (
    description.includes("credit") &&
    profile.creditScoreRange === "below_600"
  ) {
    score -= 20;
    blockers.push("Credit score may reduce approval odds.");
  }

  if (
    profile.fundingNeed &&
    profile.fundingNeed > 250000 &&
    option.category === "microloan"
  ) {
    score -= 25;
    blockers.push("Funding need may exceed typical microloan limits.");
  }

  return {
    optionId: option.id,
    score: Math.max(0, Math.min(100, score)),
    reasons,
    blockers,
  };
}
