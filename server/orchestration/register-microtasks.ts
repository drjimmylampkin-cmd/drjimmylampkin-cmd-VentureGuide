import { registerMicroTask } from "./microtask-registry";
import { agentRegistry } from "../agents/agent-registry";
import {
  scoreFundingEligibility,
  type FundingEligibilityOption,
  type FundingEligibilityProfile,
} from "../engines/funding/funding-eligibility-engine";
import { discoverLicenseRequirements } from "../engines/licenses/license-discovery-engine";
import { evaluateComplianceRules } from "../engines/compliance/compliance-rule-engine";
import { buildFormationPlan } from "../engines/formation/formation-engine";
import { predictWithMlService } from "../services/ml-predictor-client";

let registered = false;

export function registerDefaultMicroTasks(): void {
  if (registered) return;
  registered = true;

  registerMicroTask("formation.plan", async (input) => {
    return buildFormationPlan(input as Parameters<typeof buildFormationPlan>[0]);
  });

  registerMicroTask("compliance.evaluate", async (input) => {
    return evaluateComplianceRules(
      input as Parameters<typeof evaluateComplianceRules>[0],
    );
  });

  registerMicroTask("licenses.discover", async (input) => {
    return discoverLicenseRequirements(
      input as Parameters<typeof discoverLicenseRequirements>[0],
    );
  });

  registerMicroTask("funding.eligibility.score", async (input) => {
    const profile = (input.profile ?? {}) as FundingEligibilityProfile;
    const options = (input.options ?? []) as FundingEligibilityOption[];

    if (!Array.isArray(options) || options.length === 0) {
      throw new Error(
        "funding.eligibility.score requires an `options` array of funding options.",
      );
    }

    const scored = options.map((option) =>
      scoreFundingEligibility(profile, option),
    );

    return { scored };
  });

  registerMicroTask("ai.agent.run", async (input) => {
    const agentName = String(input.agent ?? "");
    const agent = agentRegistry[agentName as keyof typeof agentRegistry];

    if (!agent) {
      throw new Error(`Unknown AI agent: ${agentName}`);
    }

    return agent.run(input.input ?? {});
  });

  registerMicroTask("ml.predict", async (input) => {
    return predictWithMlService(input);
  });

  registerMicroTask("audit.record", async (input) => {
    return {
      recorded: true,
      at: new Date().toISOString(),
      inputKeys: Object.keys(input),
    };
  });
}
