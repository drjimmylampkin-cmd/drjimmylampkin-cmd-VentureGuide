import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

interface MigrationJournal {
  entries: Array<{
    idx: number;
    tag: string;
    when: number;
  }>;
}

export interface MigrationManifestEntry {
  idx: number;
  tag: string;
  when: number;
  filePath: string;
  hash: string;
}

export interface AppliedMigrationRecord {
  hash: string;
  createdAt: number;
}

export interface StripeEventsSchemaSnapshot {
  tableName: string | null;
  columns: Array<{
    columnName: string;
    dataType: string;
    isNullable: string;
    columnDefault: string | null;
  }>;
  primaryKeyDefinitions: string[];
  indexes: Array<{
    indexName: string;
    indexDefinition: string;
  }>;
}

function assertJournalEntry(
  entry: MigrationJournal["entries"][number],
  position: number,
): void {
  if (!Number.isInteger(entry.idx) || entry.idx < 0) {
    throw new Error(`Migration journal entry ${position} has an invalid idx`);
  }
  if (!entry.tag || !/^[a-zA-Z0-9_]+$/.test(entry.tag)) {
    throw new Error(`Migration journal entry ${position} has an invalid tag`);
  }
  if (!Number.isSafeInteger(entry.when) || entry.when <= 0) {
    throw new Error(`Migration journal entry ${entry.tag} has an invalid timestamp`);
  }
}

export function hashMigrationSql(sql: string): string {
  return createHash("sha256").update(sql).digest("hex");
}

export function readMigrationManifest(folder: string): MigrationManifestEntry[] {
  const journalPath = resolve(folder, "meta", "_journal.json");
  if (!existsSync(journalPath)) {
    throw new Error(`Migration journal is missing: ${journalPath}`);
  }

  const journal = JSON.parse(
    readFileSync(journalPath, "utf8"),
  ) as MigrationJournal;
  if (!Array.isArray(journal.entries)) {
    throw new Error(`Migration journal entries are invalid: ${journalPath}`);
  }

  const tags = new Set<string>();
  const timestamps = new Set<number>();
  return journal.entries.map((entry, position) => {
    assertJournalEntry(entry, position);
    if (tags.has(entry.tag)) {
      throw new Error(`Migration journal contains duplicate tag: ${entry.tag}`);
    }
    if (timestamps.has(entry.when)) {
      throw new Error(
        `Migration journal contains duplicate timestamp: ${entry.when}`,
      );
    }
    tags.add(entry.tag);
    timestamps.add(entry.when);

    const filePath = resolve(folder, `${entry.tag}.sql`);
    if (!existsSync(filePath)) {
      throw new Error(`Migration file is missing: ${filePath}`);
    }
    const sql = readFileSync(filePath, "utf8");
    return {
      idx: entry.idx,
      tag: entry.tag,
      when: entry.when,
      filePath,
      hash: hashMigrationSql(sql),
    };
  });
}

export function findMissingMigrations(
  manifest: MigrationManifestEntry[],
  applied: AppliedMigrationRecord[],
): MigrationManifestEntry[] {
  const appliedHashes = new Set(
    applied.map((record) => record.hash.trim().toLowerCase()),
  );
  return manifest.filter(
    (migration) => !appliedHashes.has(migration.hash.toLowerCase()),
  );
}

export function migrationHistoryError(
  manifest: MigrationManifestEntry[],
  applied: AppliedMigrationRecord[],
): Error | null {
  const missing = findMissingMigrations(manifest, applied);
  if (missing.length === 0) return null;

  const latestApplied = applied.reduce(
    (latest, record) => Math.max(latest, record.createdAt),
    0,
  );
  const historicalGaps = missing.filter(
    (migration) => migration.when <= latestApplied,
  );
  const pending = missing.filter((migration) => migration.when > latestApplied);
  const details = [
    historicalGaps.length > 0
      ? `history gaps: ${historicalGaps.map((entry) => entry.tag).join(", ")}`
      : null,
    pending.length > 0
      ? `pending: ${pending.map((entry) => entry.tag).join(", ")}`
      : null,
  ]
    .filter(Boolean)
    .join("; ");

  return new Error(
    `Database migration history is incomplete: ${missing.length} of ${manifest.length} migration records are missing (${details}). Run the migration status/repair procedure before starting this release.`,
  );
}

export function validateStripeEventsSchema(
  snapshot: StripeEventsSchemaSnapshot,
): string[] {
  const errors: string[] = [];
  if (snapshot.tableName !== "stripe_events") {
    return ["public.stripe_events does not exist"];
  }

  const columns = new Map(
    snapshot.columns.map((column) => [column.columnName, column]),
  );
  const expectedColumns = [
    { name: "id", type: "character varying", defaultRequired: false },
    { name: "type", type: "text", defaultRequired: false },
    {
      name: "processed_at",
      type: "timestamp without time zone",
      defaultRequired: true,
    },
  ];

  for (const expected of expectedColumns) {
    const column = columns.get(expected.name);
    if (!column) {
      errors.push(`stripe_events.${expected.name} is missing`);
      continue;
    }
    if (column.dataType !== expected.type) {
      errors.push(
        `stripe_events.${expected.name} has type ${column.dataType}; expected ${expected.type}`,
      );
    }
    if (column.isNullable !== "NO") {
      errors.push(`stripe_events.${expected.name} must be NOT NULL`);
    }
    if (expected.defaultRequired && !column.columnDefault) {
      errors.push(`stripe_events.${expected.name} must have a default`);
    }
  }

  const hasIdPrimaryKey = snapshot.primaryKeyDefinitions.some((definition) =>
    /^PRIMARY KEY \(id\)$/i.test(definition.trim()),
  );
  if (!hasIdPrimaryKey) {
    errors.push("stripe_events must have a primary key on id");
  }

  const typeIndex = snapshot.indexes.find(
    (index) => index.indexName === "stripe_events_type_idx",
  );
  if (!typeIndex || !/\(type\)/i.test(typeIndex.indexDefinition)) {
    errors.push("stripe_events_type_idx must index type");
  }

  return errors;
}
