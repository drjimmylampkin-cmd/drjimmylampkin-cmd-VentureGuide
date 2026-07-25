import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const schemaPath = resolve(process.cwd(), "shared/schema.ts");
const schemaSource = readFileSync(schemaPath, "utf8");
const phase2Migration = readFileSync(
  resolve(process.cwd(), "migrations/0011_production_hardening_phase2.sql"),
  "utf8",
);
const mlMigration = readFileSync(
  resolve(process.cwd(), "migrations/0012_ml_governance_storage.sql"),
  "utf8",
);

// Legacy columns are allowed only while they are migrated through an explicit
// expand/contract release. New boolean-as-text columns must never be added.
const legacyTextBooleanColumns = new Set([
  "email_verified",
  "active",
  "pro_only",
  "recommended",
  "completed",
]);

function textBooleanCandidates(source: string): string[] {
  const candidates: string[] = [];
  const pattern = /text\("([a-z0-9_]+)"\)[^\n]*\.default\("(true|false)"\)/gi;
  for (const match of source.matchAll(pattern)) candidates.push(match[1]);
  return candidates;
}

describe("database schema governance", () => {
  it("does not introduce unapproved boolean-as-text columns", () => {
    const candidates = textBooleanCandidates(schemaSource);
    const unexpected = candidates.filter(
      (column) => !legacyTextBooleanColumns.has(column),
    );
    expect(unexpected).toEqual([]);
  });

  it("uses timezone-aware timestamps for phase-two security and job controls", () => {
    expect(phase2Migration).toContain("timestamptz");
    expect(phase2Migration).not.toMatch(/\btimestamp\s+(without\s+time\s+zone\s+)?/i);
    expect(mlMigration).toContain("timestamptz");
    expect(mlMigration).not.toMatch(/\btimestamp\s+(without\s+time\s+zone\s+)?/i);
  });

  it("constrains durable job status and creates lease/idempotency indexes", () => {
    expect(phase2Migration).toContain("jobs_status_check");
    expect(phase2Migration).toContain("completed_with_warnings");
    expect(phase2Migration).toContain("jobs_eligible_idx");
    expect(phase2Migration).toContain("jobs_idempotency_key_unique_idx");
    expect(phase2Migration).toContain("lease_expires_at");
    expect(phase2Migration).toContain("heartbeat_at");
  });

  it("adds organization foreign keys and organization-first indexes", () => {
    expect(phase2Migration).toContain("business_plans_organization_fk");
    expect(phase2Migration).toContain("formation_filings_organization_fk");
    expect(phase2Migration).toMatch(
      /business_plans_organization_updated_idx[\s\S]*organization_id[\s\S]*updated_at/i,
    );
  });

  it("permits only one champion model per governed model", () => {
    expect(mlMigration).toContain("ml_one_champion_per_model_idx");
    expect(mlMigration).toContain("WHERE stage = 'champion'");
  });
});
