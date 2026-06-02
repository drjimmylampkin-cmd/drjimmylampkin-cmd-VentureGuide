import { z } from "zod";

export const BusinessPlanScoreInputSchema = z.object({
  problem: z.string().min(10),
  customer: z.string().min(5),
  solution: z.string().min(10),
  market: z.string().min(5),
  revenueModel: z.string().min(5),
  acquisitionStrategy: z.string().min(5),
  costs: z.string().optional(),
  risks: z.string().optional(),
});

export type BusinessPlanScoreInput = z.infer<
  typeof BusinessPlanScoreInputSchema
>;

export interface BusinessPlanScoreResult {
  score: number;
  maxScore: number;
  breakdown: Record<string, number>;
  recommendations: string[];
}

/**
 * Deterministic investor-readiness scoring. The rubric rewards specificity
 * across the core plan dimensions. It is intentionally transparent (the
 * breakdown is returned) so founders can see exactly what drove the score.
 */
export function scoreBusinessPlan(
  input: BusinessPlanScoreInput,
): BusinessPlanScoreResult {
  const parsed = BusinessPlanScoreInputSchema.parse(input);

  const breakdown = {
    problemClarity: parsed.problem.length >= 80 ? 15 : 8,
    customerDefinition: parsed.customer.length >= 60 ? 15 : 8,
    solutionSpecificity: parsed.solution.length >= 80 ? 15 : 8,
    marketUnderstanding: parsed.market.length >= 80 ? 15 : 8,
    revenueModel: parsed.revenueModel.length >= 60 ? 15 : 8,
    acquisitionStrategy: parsed.acquisitionStrategy.length >= 60 ? 15 : 8,
    costAwareness: parsed.costs && parsed.costs.length >= 40 ? 5 : 2,
    riskAwareness: parsed.risks && parsed.risks.length >= 40 ? 5 : 2,
  };

  const score = Object.values(breakdown).reduce(
    (sum, value) => sum + value,
    0,
  );

  return {
    score,
    maxScore: 100,
    breakdown,
    recommendations: [
      score < 75
        ? "Strengthen customer definition, revenue model, and acquisition strategy before seeking funding."
        : "Plan is sufficiently detailed for advisor review; validate claims with market evidence.",
    ],
  };
}
