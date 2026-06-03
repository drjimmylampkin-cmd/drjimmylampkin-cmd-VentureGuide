import { describe, expect, it } from "vitest";
import { scoreBusinessPlan } from "../server/engines/business-plan/business-plan-score-engine";

const detailed = {
  problem:
    "Small contractors lose hours every week reconciling receipts by hand and miss tax deductions because their records are scattered across apps.",
  customer:
    "Independent licensed contractors in the US with one to five employees and under one million in annual revenue.",
  solution:
    "A mobile-first bookkeeping assistant that auto-categorizes receipts, syncs to accounting tools, and flags likely deductions in real time.",
  market:
    "There are over two million small contracting firms in the US spending billions annually on bookkeeping and accounting services.",
  revenueModel:
    "Flat monthly subscription per seat with an annual discount and a premium tax-filing add-on.",
  acquisitionStrategy:
    "Partnerships with trade associations, targeted ads in contractor forums, and a referral program with existing customers.",
  costs:
    "Primary costs are engineering salaries, cloud hosting, and customer support staffing as the base grows.",
  risks:
    "Incumbent accounting suites could bundle similar features; mitigated by a sharper contractor-specific workflow.",
};

describe("scoreBusinessPlan", () => {
  it("awards a high score to a detailed plan", () => {
    const result = scoreBusinessPlan(detailed);
    expect(result.maxScore).toBe(100);
    expect(result.score).toBeGreaterThanOrEqual(75);
    expect(result.recommendations[0]).toMatch(/advisor review/i);
  });

  it("returns a transparent per-dimension breakdown", () => {
    const result = scoreBusinessPlan(detailed);
    expect(Object.keys(result.breakdown)).toEqual(
      expect.arrayContaining([
        "problemClarity",
        "customerDefinition",
        "solutionSpecificity",
        "marketUnderstanding",
        "revenueModel",
        "acquisitionStrategy",
        "costAwareness",
        "riskAwareness",
      ]),
    );
  });

  it("scores a thin plan lower and recommends strengthening it", () => {
    const result = scoreBusinessPlan({
      problem: "people need help",
      customer: "everyone",
      solution: "an app to help",
      market: "broad",
      revenueModel: "ads ok",
      acquisitionStrategy: "social",
    });
    expect(result.score).toBeLessThan(75);
    expect(result.recommendations[0]).toMatch(/before seeking funding/i);
  });
});
