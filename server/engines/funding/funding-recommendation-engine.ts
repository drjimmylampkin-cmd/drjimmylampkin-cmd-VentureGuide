import type { FundingOption, FundingProfile } from "@shared/schema";

export interface RankedFundingOption {
  option: FundingOption;
  score: number;
  reasons: string[];
  warnings: string[];
}

function haystackFor(option: FundingOption): string {
  const features = Array.isArray(option.features)
    ? option.features.join(" ")
    : "";
  return `${option.name} ${option.category} ${option.description} ${features}`.toLowerCase();
}

function matchesCategory(
  option: FundingOption,
  categories: readonly string[],
): boolean {
  if (categories.length === 0) return false;
  const text = `${option.category} ${option.name}`.toLowerCase();
  return categories.some(
    (category) =>
      category.length > 0 && text.includes(category.toLowerCase()),
  );
}

/**
 * Rank funding options against a user profile.
 * Deterministic and explainable — every ranked result includes the
 * reasons it scored higher and any warnings the operator should
 * relay to the user.
 */
export function rankFundingOptions(
  profile: Pick<
    FundingProfile,
    | "businessStage"
    | "monthlyRevenue"
    | "creditScoreRange"
    | "fundingNeed"
    | "preferredCategories"
  >,
  options: FundingOption[],
): RankedFundingOption[] {
  const preferredCategories = profile.preferredCategories ?? [];

  const ranked = options.map((option) => {
    let score = 50;
    const reasons: string[] = [];
    const warnings: string[] = [];
    const text = haystackFor(option);

    if (matchesCategory(option, preferredCategories)) {
      score += 20;
      reasons.push("Matches preferred funding categories.");
    }

    if (profile.businessStage) {
      const stage = profile.businessStage.toLowerCase();
      if (text.includes(stage)) {
        score += 10;
        reasons.push(`Mentions business stage: ${profile.businessStage}.`);
      }
    }

    if (typeof profile.fundingNeed === "number" && profile.fundingNeed > 0) {
      const isLargeCapital = /loan|sba|line|credit|debt/i.test(
        `${option.name} ${option.category}`,
      );
      if (profile.fundingNeed > 250_000 && isLargeCapital) {
        score += 10;
        reasons.push("Potential fit for larger capital need.");
      }
      if (profile.fundingNeed < 25_000 && /grant|micro/i.test(option.category)) {
        score += 8;
        reasons.push("Potential fit for smaller capital need.");
      }
    }

    if (
      /grant/i.test(option.category) &&
      typeof profile.monthlyRevenue === "number" &&
      profile.monthlyRevenue > 100_000
    ) {
      warnings.push(
        "Some grant programs cap eligibility based on revenue. Verify eligibility before applying.",
      );
    }

    if (
      /loan|credit/i.test(option.category) &&
      profile.creditScoreRange &&
      /poor|low|below/i.test(profile.creditScoreRange)
    ) {
      warnings.push(
        "Many loan products require stronger credit. Confirm eligibility criteria before applying.",
      );
    }

    const finalScore = Math.max(0, Math.min(100, score));

    return {
      option,
      score: finalScore,
      reasons,
      warnings,
    };
  });

  ranked.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.option.name.localeCompare(b.option.name);
  });

  return ranked;
}
