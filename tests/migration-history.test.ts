import { createHash } from "node:crypto";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  classifyMigrationHistory,
  findMissingMigrations,
  migrationHistoryError,
  readMigrationManifest,
  validateStripeEventsSchema,
  type MigrationManifestEntry,
} from "../server/lib/migration-history";

const temporaryDirectories: string[] = [];

async function migrationFolder(
  entries: Array<{ idx: number; tag: string; when: number; sql: string }>,
): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "ventureguide-migrations-"));
  temporaryDirectories.push(root);
  const folder = join(root, "migrations");
  await mkdir(join(folder, "meta"), { recursive: true });
  await writeFile(
    join(folder, "meta", "_journal.json"),
    JSON.stringify({
      version: "7",
      dialect: "postgresql",
      entries: entries.map(({ idx, tag, when }) => ({
        idx,
        version: "7",
        tag,
        when,
        breakpoints: true,
      })),
    }),
  );
  await Promise.all(
    entries.map((entry) =>
      writeFile(join(folder, `${entry.tag}.sql`), entry.sql),
    ),
  );
  return folder;
}

afterEach(async () => {
  await Promise.all(
    temporaryDirectories.splice(0).map((directory) =>
      rm(directory, { recursive: true, force: true }),
    ),
  );
});

describe("migration history manifest", () => {
  it("uses the exact SQL bytes for the Drizzle migration hash", async () => {
    const sql = "CREATE TABLE example (id text PRIMARY KEY);\n";
    const folder = await migrationFolder([
      { idx: 0, tag: "0000_example", when: 1000, sql },
    ]);

    expect(readMigrationManifest(folder)).toEqual([
      expect.objectContaining({
        idx: 0,
        tag: "0000_example",
        when: 1000,
        hash: createHash("sha256").update(sql).digest("hex"),
      }),
    ]);
  });

  it("rejects duplicate journal tags and timestamps", async () => {
    const duplicateTag = await migrationFolder([
      { idx: 0, tag: "0000_example", when: 1000, sql: "SELECT 1;" },
      { idx: 1, tag: "0000_example", when: 2000, sql: "SELECT 2;" },
    ]);
    expect(() => readMigrationManifest(duplicateTag)).toThrow(
      "duplicate tag",
    );

    const duplicateTimestamp = await migrationFolder([
      { idx: 0, tag: "0000_example", when: 1000, sql: "SELECT 1;" },
      { idx: 1, tag: "0001_example", when: 1000, sql: "SELECT 2;" },
    ]);
    expect(() => readMigrationManifest(duplicateTimestamp)).toThrow(
      "duplicate timestamp",
    );
  });

  it("detects a historical hash gap even when row counts match", () => {
    const manifest: MigrationManifestEntry[] = [
      {
        idx: 0,
        tag: "0000_example",
        when: 1000,
        filePath: "/migrations/0000_example.sql",
        hash: "expected-a",
      },
      {
        idx: 1,
        tag: "0001_example",
        when: 2000,
        filePath: "/migrations/0001_example.sql",
        hash: "expected-b",
      },
    ];
    const applied = [
      { hash: "unrelated", createdAt: 1500 },
      { hash: "expected-b", createdAt: 2000 },
    ];

    expect(findMissingMigrations(manifest, applied).map(({ tag }) => tag)).toEqual([
      "0000_example",
    ]);
    expect(migrationHistoryError(manifest, applied)?.message).toContain(
      "history gaps: 0000_example",
    );
  });

  it("separates rewritten migrations from genuine gaps and pending tails", () => {
    const manifest: MigrationManifestEntry[] = [
      {
        idx: 0,
        tag: "0000_rewritten",
        when: 1000,
        filePath: "/migrations/0000_rewritten.sql",
        hash: "edited-after-apply",
      },
      {
        idx: 1,
        tag: "0001_gap",
        when: 2000,
        filePath: "/migrations/0001_gap.sql",
        hash: "never-recorded",
      },
      {
        idx: 2,
        tag: "0002_applied",
        when: 3000,
        filePath: "/migrations/0002_applied.sql",
        hash: "recorded",
      },
      {
        idx: 3,
        tag: "0003_pending",
        when: 4000,
        filePath: "/migrations/0003_pending.sql",
        hash: "not-yet-applied",
      },
    ];
    const applied = [
      { hash: "original-bytes", createdAt: 1000 },
      { hash: "recorded", createdAt: 3000 },
    ];

    const history = classifyMigrationHistory(manifest, applied);
    expect(history.rewritten.map(({ tag }) => tag)).toEqual(["0000_rewritten"]);
    expect(history.historicalGaps.map(({ tag }) => tag)).toEqual(["0001_gap"]);
    expect(history.pending.map(({ tag }) => tag)).toEqual(["0003_pending"]);
    expect(migrationHistoryError(manifest, applied)?.message).toContain(
      "rewritten after apply: 0000_rewritten",
    );
  });
});

describe("stripe_events schema attestation", () => {
  it("accepts the exact reviewed migration shape", () => {
    expect(
      validateStripeEventsSchema({
        tableName: "stripe_events",
        columns: [
          {
            columnName: "id",
            dataType: "character varying",
            isNullable: "NO",
            columnDefault: null,
            characterMaximumLength: 255,
          },
          {
            columnName: "type",
            dataType: "text",
            isNullable: "NO",
            columnDefault: null,
          },
          {
            columnName: "processed_at",
            dataType: "timestamp without time zone",
            isNullable: "NO",
            columnDefault: "CURRENT_TIMESTAMP",
          },
        ],
        primaryKeyDefinitions: ["PRIMARY KEY (id)"],
        indexes: [
          {
            indexName: "stripe_events_type_idx",
            indexDefinition:
              "CREATE INDEX stripe_events_type_idx ON public.stripe_events USING btree (type)",
          },
        ],
      }),
    ).toEqual([]);
  });

  it("refuses a stripe_events.id column narrower than a Stripe event id", () => {
    expect(
      validateStripeEventsSchema({
        tableName: "stripe_events",
        columns: [
          {
            columnName: "id",
            dataType: "character varying",
            isNullable: "NO",
            columnDefault: null,
            characterMaximumLength: 32,
          },
          {
            columnName: "type",
            dataType: "text",
            isNullable: "NO",
            columnDefault: null,
          },
          {
            columnName: "processed_at",
            dataType: "timestamp without time zone",
            isNullable: "NO",
            columnDefault: "CURRENT_TIMESTAMP",
          },
        ],
        primaryKeyDefinitions: ["PRIMARY KEY (id)"],
        indexes: [
          {
            indexName: "stripe_events_type_idx",
            indexDefinition:
              "CREATE INDEX stripe_events_type_idx ON public.stripe_events USING btree (type)",
          },
        ],
      }),
    ).toEqual([
      "stripe_events.id holds 32 characters; Stripe event ids require at least 66",
    ]);
  });

  it("refuses bookkeeping repair when required objects are missing", () => {
    expect(
      validateStripeEventsSchema({
        tableName: "stripe_events",
        columns: [],
        primaryKeyDefinitions: [],
        indexes: [],
      }),
    ).toEqual([
      "stripe_events.id is missing",
      "stripe_events.type is missing",
      "stripe_events.processed_at is missing",
      "stripe_events must have a primary key on id",
      "stripe_events_type_idx must index type",
    ]);
  });
});
