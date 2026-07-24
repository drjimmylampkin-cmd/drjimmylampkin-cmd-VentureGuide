import { describe, expect, it } from "vitest";
import { runWorkflowSync } from "../server/orchestration/workflow-engine";

describe("business_launch workflow", () => {
  it("normalizes shared input for every deterministic microtask", async () => {
    const result = await runWorkflowSync({
      workflow: "business_launch",
      input: {
        businessName: "VentureGuide Test LLC",
        stateAbbr: "NV",
        entityType: "LLC",
        industry: "Professional Services",
        city: "Las Vegas",
        county: "Clark",
        hasEmployees: false,
        hasPhysicalLocation: false,
        sellsTaxableGoods: false,
        profile: {
          businessStage: "operating",
          monthlyRevenue: 25000,
          fundingNeed: 40000,
          preferredCategories: ["microloan"],
        },
        options: [
          {
            id: 1,
            name: "Test Microloan",
            category: "microloan",
            description: "Small business working capital",
            features: ["startup friendly"],
          },
        ],
      },
      shadowMl: true,
    });

    expect(result.ok).toBe(true);
    expect(result.results.map((entry) => entry.task)).toEqual([
      "formation.plan",
      "licenses.discover",
      "compliance.evaluate",
      "funding.eligibility.score",
      "audit.record",
    ]);
    expect(result.results.every((entry) => entry.ok)).toBe(true);
  });
});
