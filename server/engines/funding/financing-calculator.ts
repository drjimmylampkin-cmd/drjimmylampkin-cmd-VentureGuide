import type {
  FinancingCalculationInput,
  FinancingCalculationResult,
} from "@shared/financing";

function money(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Calculate financing costs only from user- or provider-supplied terms.
 * Recommendation code must not insert an unverified rate into this function.
 */
export function calculateFinancingCost(
  input: FinancingCalculationInput,
): FinancingCalculationResult {
  if (input.calculationType === "factor_rate") {
    const totalRepayment = input.advanceAmount * input.factorRate;
    const totalFinancingCost = totalRepayment - input.advanceAmount;
    const simpleAnnualizedCostPercentage =
      (totalFinancingCost / input.advanceAmount) *
      (365 / input.estimatedTermDays) *
      100;

    return {
      calculationType: "factor_rate",
      totalRepayment: money(totalRepayment),
      totalFinancingCost: money(totalFinancingCost),
      estimatedDailyPayment: money(
        totalRepayment / input.estimatedTermDays,
      ),
      simpleAnnualizedCostPercentage: money(
        simpleAnnualizedCostPercentage,
      ),
      warning:
        "This simple annualized percentage is not an APR. Daily withdrawals, fees, renewals, and irregular revenue can make the effective cost materially different.",
    };
  }

  const monthlyRate = input.annualPercentageRate / 100 / 12;
  const monthlyPayment =
    monthlyRate === 0
      ? input.principal / input.termMonths
      : (input.principal *
          monthlyRate *
          Math.pow(1 + monthlyRate, input.termMonths)) /
        (Math.pow(1 + monthlyRate, input.termMonths) - 1);
  const totalRepayment = monthlyPayment * input.termMonths;

  return {
    calculationType: "amortizing",
    monthlyPayment: money(monthlyPayment),
    totalRepayment: money(totalRepayment),
    totalFinancingCost: money(totalRepayment - input.principal),
    annualPercentageRate: input.annualPercentageRate,
    termMonths: input.termMonths,
  };
}
