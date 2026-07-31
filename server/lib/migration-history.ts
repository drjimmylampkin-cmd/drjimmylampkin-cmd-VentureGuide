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
    characterMaximumLength?: number | null;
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

export interface MigrationHistoryClassification {
  /** Journal entries newer than everything applied; the migration job runs these. */
  pending: MigrationManifestEntry[];
  /** Journal entries older than the newest applied record and never recorded. */
  historicalGaps: MigrationManifestEntry[];
  /**
   * Journal entries whose timestamp is already recorded under a different hash:
   * the SQL file was edited after being applied. Repairing bookkeeping would
   * hide the divergence, so these are reported separately.
   */
  rewritten: MigrationManifestEntry[];
}

export function classifyMigrationHistory(
  manifest: MigrationManifestEntry[],
  applied: AppliedMigrationRecord[],
): MigrationHistoryClassification {
  const missing = findMissingMigrations(manifest, applied);
  const latestApplied = applied.reduce(
    (latest, record) => Math.max(latest, record.createdAt),
    0,
  );
  const appliedByTimestamp = new Map(
    applied.map((record) => [record.createdAt, record.hash.trim().toLowerCase()]),
  );

  const rewritten: MigrationManifestEntry[] = [];
  const historicalGaps: MigrationManifestEntry[] = [];
  const pending: MigrationManifestEntry[] = [];

  for (const migration of missing) {
    const recordedHash = appliedByTimestamp.get(migration.when);
    if (recordedHash && recordedHash !== migration.hash.toLowerCase()) {
      rewritten.push(migration);
    } else if (migration.when <= latestApplied) {
      historicalGaps.push(migration);
    } else {
      pending.push(migration);
    }
  }

  return { pending, historicalGaps, rewritten };
}

export function migrationHistoryError(
  manifest: MigrationManifestEntry[],
  applied: AppliedMigrationRecord[],
): Error | null {
  const missing = findMissingMigrations(manifest, applied);
  if (missing.length === 0) return null;

  const { pending, historicalGaps, rewritten } = classifyMigrationHistory(
    manifest,
    applied,
  );
  const details = [
    rewritten.length > 0
      ? `rewritten after apply: ${rewritten.map((entry) => entry.tag).join(", ")}`
      : null,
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
  // Stripe event identifiers are currently 66 characters at their longest
  // documented form; anything narrower silently truncates and breaks replay
  // de-duplication, so the attested width is asserted explicitly.
  const MINIMUM_EVENT_ID_WIDTH = 66;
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

  const idColumn = columns.get("id");
  if (
    idColumn &&
    typeof idColumn.characterMaximumLength === "number" &&
    idColumn.characterMaximumLength < MINIMUM_EVENT_ID_WIDTH
  ) {
    errors.push(
      `stripe_events.id holds ${idColumn.characterMaximumLength} characters; Stripe event ids require at least ${MINIMUM_EVENT_ID_WIDTH}`,
    );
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
