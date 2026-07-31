import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  organizationLimitMessage,
  organizationLimitViolation,
} from "../server/services/organization-entitlement-limits";

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");

describe("evidence-integrity contracts", () => {
  it("maps database limit violations without treating unrelated errors as limits", () => {
    expect(
      organizationLimitViolation({
        code: "P0001",
        message: "organization_members_limit_reached",
      }),
    ).toBe("members");
    expect(
      organizationLimitViolation({
        code: "P0001",
        message: "organization_business_plans_limit_reached",
      }),
    ).toBe("businessPlans");
    expect(organizationLimitViolation(new Error("unrelated"))).toBeNull();
    expect(organizationLimitMessage("members")).toMatch(/member limit/i);
  });

  it("enforces advertised resource limits under a transaction lock", () => {
    const migration = read("migrations/0013_entitlement_limit_enforcement.sql");
    expect(migration).toMatch(/pg_advisory_xact_lock/);
    expect(migration).toMatch(/organization_members_entitlement_limit/);
    expect(migration).toMatch(/business_plans_entitlement_limit/);
    expect(migration).toMatch(/organization_members_limit_reached/);
    expect(migration).toMatch(/organization_business_plans_limit_reached/);

    const verifier = read("scripts/verify-entitlement-limits.ts");
    expect(verifier).toMatch(/SAVEPOINT \\${savepoint}/);
    expect(verifier).toMatch(/"member_overflow"/);
    expect(verifier).toMatch(/"plan_overflow"/);
  });

  it("does not advertise a commercial monthly AI allowance that is not plan-bound", () => {
    expect(read("server/services/stripe-subscriptions.ts")).not.toMatch(
      /monthlyAiRuns/,
    );
    expect(read("server/routes/organizations.ts")).not.toMatch(/monthlyAiRuns/);
  });

  it("binds tutor provider calls to the authenticated quota identity", () => {
    expect(read("server/engines/tutor/tutor-engine.ts")).toMatch(
      /userId: input\.userId/,
    );
    expect(read("server/routes/ai-tutor.ts")).toMatch(
      /generateTutorReply\(\{\s*userId,/,
    );
    expect(read("server/routes/ai-agents.ts")).toMatch(
      /requireAuth,\s*validateBody\(aiAgentRunSchema\)/,
    );
  });

  it("requires exact-SHA application and Stripe test-mode certification", () => {
    for (const path of [
      ".github/workflows/ci.yml",
      ".github/workflows/stripe-test-mode-certification.yml",
    ]) {
      const workflow = read(path);
      expect(workflow).toMatch(/candidate_sha:/);
      expect(workflow).toMatch(/pull_request_number:/);
      expect(workflow).toMatch(/ref: \$\{\{ inputs\.candidate_sha \}\}/);
      expect(workflow).toMatch(/verify-pr-evidence-claims\.mjs/);
    }
    const lifecycle = read("scripts/certify-stripe-test-mode.ts");
    expect(lifecycle).toMatch(/sk_test_/);
    expect(lifecycle).toMatch(/stripe\.subscriptions\.create/);
    expect(lifecycle).toMatch(/stripe\.subscriptions\.cancel/);
    expect(lifecycle).toMatch(/lifecycle\.json/);
  });
});
