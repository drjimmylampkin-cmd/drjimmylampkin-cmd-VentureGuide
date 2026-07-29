import { describe, expect, it } from "vitest";
import { calculateFinancingCost } from "../server/engines/funding/financing-calculator";

describe("financing cost calculator", () => {
  it("calculates an amortizing monthly payment and total repayment", () => {
    const result = calculateFinancingCost({
      calculationType: "amortizing",
      principal: 10_000,
      annualPercentageRate: 12,
      termMonths: 12,
    });

    expect(result.calculationType).toBe("amortizing");
    if (result.calculationType !== "amortizing") return;
    expect(result.monthlyPayment).toBeCloseTo(888.49, 2);
    expect(result.totalRepayment).toBeCloseTo(10_661.85, 2);
    expect(result.totalFinancingCost).toBeCloseTo(661.85, 2);
  });

  it("handles a zero APR without division by zero", () => {
    const result = calculateFinancingCost({
      calculationType: "amortizing",
      principal: 12_000,
      annualPercentageRate: 0,
      termMonths: 12,
    });

    expect(result).toMatchObject({
      monthlyPayment: 1_000,
      totalRepayment: 12_000,
      totalFinancingCost: 0,
    });
  });

  it("shows total factor-rate repayment and clearly rejects APR equivalence", () => {
    const result = calculateFinancingCost({
      calculationType: "factor_rate",
      advanceAmount: 20_000,
      factorRate: 1.3,
      estimatedTermDays: 180,
    });

    expect(result.calculationType).toBe("factor_rate");
    if (result.calculationType !== "factor_rate") return;
    expect(result.totalRepayment).toBe(26_000);
    expect(result.totalFinancingCost).toBe(6_000);
    expect(result.estimatedDailyPayment).toBeCloseTo(144.44, 2);
    expect(result.warning).toMatch(/not an APR/i);
  });
});
