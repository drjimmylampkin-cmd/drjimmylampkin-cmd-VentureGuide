import { describe, expect, it } from "vitest";
import { runWorkflowSync } from "../server/orchestration/workflow-engine";

describe("workflow engine", () => {
  it("runs the compliance_review plan and reports results per microtask", async () => {
    const result = await runWorkflowSync({
      workflow: "compliance_review",
      input: {
        stateAbbr: "CA",
        city: "San Diego",
        entityType: "llc",
        industry: "technology",
        sellsTaxableGoods: false,
        servesFood: false,
        hasEmployees: false,
        hasPhysicalLocation: false,
      },
      shadowMl: true,
    });

    expect(result.workflow).toBe("compliance_review");
    expect(result.mode).toBe("sync");
    const tasks = result.results.map((r) => r.task);
    expect(tasks).toEqual([
      "licenses.discover",
      "compliance.evaluate",
      "audit.record",
    ]);
    for (const r of result.results) {
      expect(r.ok).toBe(true);
    }
    expect(result.ok).toBe(true);
  });

  it("runs ml.predict in shadow mode without failing the workflow when ML is unconfigured", async () => {
    const prevUrl = process.env.ML_SERVICE_URL;
    const prevToken = process.env.ML_SERVICE_TOKEN;
    delete process.env.ML_SERVICE_URL;
    delete process.env.ML_SERVICE_TOKEN;

    try {
      const result = await runWorkflowSync({
        workflow: "ml_scoring",
        input: { features: { monthlyRevenue: 5000 } },
        shadowMl: true,
      });

      const ml = result.results.find((r) => r.task === "ml.predict");
      expect(ml).toBeDefined();
      expect(ml?.warnings).toContain("shadow_ml");
      // ml.predict returns a fallback object (ok:true at registry level
      // because the handler resolved), and the workflow treats ml.predict
      // as non-fatal.
      expect(result.ok).toBe(true);
    } finally {
      if (prevUrl !== undefined) process.env.ML_SERVICE_URL = prevUrl;
      if (prevToken !== undefined) process.env.ML_SERVICE_TOKEN = prevToken;
    }
  });
});
