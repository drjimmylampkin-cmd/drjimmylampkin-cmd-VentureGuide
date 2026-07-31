import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function source(path: string): string {
  return readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
}

describe("evidence integrity contracts", () => {
  it("binds the manually dispatched CI run to an exact pull-request head", () => {
    const workflow = source(".github/workflows/ci.yml");
    expect(workflow).toContain("candidate_sha:");
    expect(workflow).toContain("pull_request_number:");
    expect(workflow).toContain("ref: ${{ inputs.candidate_sha }}");
    expect(workflow).toContain("verify-pr-evidence-claims.mjs");
    expect(workflow).not.toContain("${{ github.sha }}");
  });

  it("uses the five-stage evidence ladder and immutable CI links", () => {
    const policy = source("docs/EVIDENCE_LADDER.md");
    for (const status of [
      "implemented_in_source",
      "locally_tested",
      "ci_verified",
      "staging_verified",
      "production_verified",
    ]) {
      expect(policy).toContain(status);
    }
    expect(source("scripts/verify-pr-evidence-claims.mjs")).toContain(
      "/actions\\/runs\\/\\d+/",
    );
  });

  it("enforces member and business-plan limits at the database boundary", () => {
    const migration = source(
      "migrations/0017_entitlement_limit_enforcement.sql",
    );
    expect(migration).toContain("pg_advisory_xact_lock");
    expect(migration).toContain("organization_members_entitlement_limit");
    expect(migration).toContain("business_plans_entitlement_limit");
    expect(migration).toContain("organization_members_limit_reached");
    expect(migration).toContain("organization_business_plans_limit_reached");

    const journal = JSON.parse(source("migrations/meta/_journal.json")) as {
      entries: Array<{ idx: number; tag: string }>;
    };
    const entry = journal.entries.find(
      (candidate) => candidate.tag === "0017_entitlement_limit_enforcement",
    );
    expect(entry).toBeDefined();
    expect(journal.entries[entry!.idx]?.tag).toBe(
      "0017_entitlement_limit_enforcement",
    );
  });

  it("does not advertise a plan-bound AI limit that is not plan-enforced", () => {
    const entitlements = source(
      "server/services/organization-entitlements.service.ts",
    );
    const stripe = source("server/services/stripe-subscriptions.ts");
    expect(entitlements).not.toContain("monthlyAiRuns");
    expect(stripe).not.toContain("monthlyAiRuns");
  });

  it("binds interactive AI generation to authenticated quota identities", () => {
    const routes = source("server/routes/ai-agents.ts");
    const registry = source("server/agents/agent-registry.ts");
    const tutor = source("server/engines/tutor/tutor-engine.ts");
    const naming = source("server/engines/naming/name-generator-engine.ts");

    expect(routes).toContain("authGuard");
    expect(routes).toContain("...req.body.input, userId");
    expect(registry).toContain(
      "Naming agent requires an authenticated user.",
    );
    expect(registry).toContain(
      "Tutor agent requires an authenticated user.",
    );
    expect(tutor).toContain("userId: input.userId");
    expect(naming).toContain("generateLLMText");
    expect(naming).toContain("userId: input.userId");
  });

  it("keeps provider lifecycle certification separate and test-mode only", () => {
    const workflow = source(
      ".github/workflows/stripe-test-mode-certification.yml",
    );
    const certification = source("scripts/certify-stripe-test-mode.ts");
    expect(workflow).toContain("environment: stripe-test-mode");
    expect(workflow).toContain("ref: ${{ inputs.candidate_sha }}");
    expect(certification).toContain('startsWith("sk_test_")');
    expect(certification).toContain("stripe.subscriptions.create");
    expect(certification).toContain("stripe.subscriptions.cancel");
  });
});
