import { readdirSync, readFileSync } from "node:fs";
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
const rlsMigration = readFileSync(
  resolve(process.cwd(), "migrations/0013_tenant_isolation_rls.sql"),
  "utf8",
);
const indexMigration = readFileSync(
  resolve(process.cwd(), "migrations/0014_organization_first_indexes.sql"),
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
    expect(phase2Migration).toContain("jobs_status_phase2_check");
    expect(phase2Migration).toContain("completed_with_warnings");
    expect(indexMigration).toContain("jobs_eligible_idx");
    expect(phase2Migration).toContain("jobs_idempotency_key_unique_idx");
    expect(phase2Migration).toContain("lease_expires_at");
    expect(phase2Migration).toContain("heartbeat_at");
  });

  it("adds organization foreign keys and organization-first indexes", () => {
    expect(phase2Migration).toContain("business_plans_organization_fk");
    expect(phase2Migration).toContain("formation_filings_organization_fk");
    expect(indexMigration).toMatch(
      /business_plans_organization_updated_idx[\s\S]*organization_id[\s\S]*updated_at/i,
    );
  });

  it("forces row-level security for tenant-scoped tables in a versioned migration", () => {
    expect(rlsMigration).toContain("FORCE ROW LEVEL SECURITY");
    expect(rlsMigration).toContain("ventureguide_app");
    expect(rlsMigration).toContain("app_current_user_id()");
    expect(rlsMigration).toContain("app_is_organization_member");
    for (const table of [
      "conversations",
      "business_plans",
      "formation_filings",
      "organization_members",
      "messages",
    ]) {
      expect(rlsMigration, table).toContain(table);
    }
  });

  it("registers every migration file in the journal", () => {
    const journal = JSON.parse(
      readFileSync(resolve(process.cwd(), "migrations/meta/_journal.json"), "utf8"),
    ) as { entries: Array<{ idx: number; tag: string }> };
    const tags = new Set(journal.entries.map((entry) => entry.tag));
    const files = readdirSync(resolve(process.cwd(), "migrations"))
      .filter((name) => name.endsWith(".sql"))
      .map((name) => name.replace(/\.sql$/, ""));

    expect(files.filter((tag) => !tags.has(tag))).toEqual([]);
    expect(journal.entries.map((entry) => entry.idx)).toEqual(
      journal.entries.map((_, index) => index),
    );
  });

  it("creates every declared table in a migration, before anything indexes it", () => {
    const journal = JSON.parse(
      readFileSync(resolve(process.cwd(), "migrations/meta/_journal.json"), "utf8"),
    ) as { entries: Array<{ idx: number; tag: string }> };

    const created = new Set<string>();
    const indexedTooEarly: string[] = [];

    for (const entry of journal.entries) {
      const sql = readFileSync(
        resolve(process.cwd(), `migrations/${entry.tag}.sql`),
        "utf8",
      );
      for (const match of sql.matchAll(
        /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?"?([a-z_][a-z0-9_]*)"?/gi,
      )) {
        created.add(match[1].toLowerCase());
      }
      for (const match of sql.matchAll(
        /CREATE\s+(?:UNIQUE\s+)?INDEX\s+(?:CONCURRENTLY\s+)?(?:IF\s+NOT\s+EXISTS\s+)?"?[a-z_][a-z0-9_]*"?\s+ON\s+"?([a-z_][a-z0-9_]*)"?/gi,
      )) {
        const table = match[1].toLowerCase();
        if (!created.has(table)) {
          indexedTooEarly.push(`${entry.tag}: ${table}`);
        }
      }
    }

    expect(indexedTooEarly).toEqual([]);

    const declared = [...schemaSource.matchAll(/pgTable\(\s*\n?\s*"([a-z_]+)"/g)].map(
      (match) => match[1],
    );
    expect(declared.filter((table) => !created.has(table))).toEqual([]);
  });

  it("permits only one champion model per governed model", () => {
    expect(mlMigration).toContain("ml_one_champion_per_model_idx");
    expect(mlMigration).toContain("WHERE stage = 'champion'");
  });
});
