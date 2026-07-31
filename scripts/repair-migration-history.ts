#!/usr/bin/env tsx
import { resolve } from "node:path";
import pg, { type PoolClient } from "pg";
import {
  classifyMigrationHistory,
  findMissingMigrations,
  readMigrationManifest,
  validateStripeEventsSchema,
  type AppliedMigrationRecord,
  type StripeEventsSchemaSnapshot,
} from "../server/lib/migration-history";

const SUPPORTED_TAG = "0009_stripe_events";
const ADVISORY_LOCK_KEY = "ventureguide.schema.migrations";

interface CliOptions {
  apply: boolean;
  help: boolean;
  tag?: string;
}

function parseOptions(argv: string[]): CliOptions {
  const options: CliOptions = { apply: false, help: false };
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "--apply") {
      options.apply = true;
    } else if (argument === "--help" || argument === "-h") {
      options.help = true;
    } else if (argument === "--tag") {
      options.tag = argv[index + 1];
      index += 1;
    } else if (argument.startsWith("--tag=")) {
      options.tag = argument.slice("--tag=".length);
    } else {
      throw new Error(`Unknown argument: ${argument}`);
    }
  }
  return options;
}

function printUsage(): void {
  console.log(`Usage:
  npm run db:migrations:repair -- --tag=${SUPPORTED_TAG}
  npm run db:migrations:repair -- --tag=${SUPPORTED_TAG} --apply

The first command is a read-only dry run. --apply inserts only the verified
Drizzle bookkeeping row; it never executes migration SQL or changes app data.`);
}

async function readAppliedMigrations(
  client: PoolClient,
): Promise<AppliedMigrationRecord[]> {
  const result = await client.query<{
    hash: string;
    created_at: string | number;
  }>(
    `SELECT hash, created_at
     FROM drizzle.__drizzle_migrations
     ORDER BY created_at ASC`,
  );
  return result.rows.map((row) => ({
    hash: row.hash,
    createdAt: Number(row.created_at),
  }));
}

async function readStripeEventsSchema(
  client: PoolClient,
): Promise<StripeEventsSchemaSnapshot> {
  const table = await client.query<{ table_name: string | null }>(
    `SELECT to_regclass('public.stripe_events')::text AS table_name`,
  );
  const columns = await client.query<{
    column_name: string;
    data_type: string;
    is_nullable: string;
    column_default: string | null;
    character_maximum_length: number | null;
  }>(
    `SELECT column_name, data_type, is_nullable, column_default, character_maximum_length
     FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'stripe_events'
     ORDER BY ordinal_position`,
  );
  const primaryKeys = await client.query<{ definition: string }>(
    `SELECT pg_get_constraintdef(oid) AS definition
     FROM pg_constraint
     WHERE conrelid = to_regclass('public.stripe_events')
       AND contype = 'p'`,
  );
  const indexes = await client.query<{
    indexname: string;
    indexdef: string;
  }>(
    `SELECT indexname, indexdef
     FROM pg_indexes
     WHERE schemaname = 'public' AND tablename = 'stripe_events'`,
  );

  return {
    tableName: table.rows[0]?.table_name?.replace(/^public\./, "") ?? null,
    columns: columns.rows.map((column) => ({
      columnName: column.column_name,
      dataType: column.data_type,
      isNullable: column.is_nullable,
      columnDefault: column.column_default,
      characterMaximumLength: column.character_maximum_length,
    })),
    primaryKeyDefinitions: primaryKeys.rows.map((row) => row.definition),
    indexes: indexes.rows.map((index) => ({
      indexName: index.indexname,
      indexDefinition: index.indexdef,
    })),
  };
}

async function main(): Promise<void> {
  const options = parseOptions(process.argv.slice(2));
  if (options.help) {
    printUsage();
    return;
  }
  if (!options.tag) {
    throw new Error(`--tag=${SUPPORTED_TAG} is required`);
  }
  if (options.tag !== SUPPORTED_TAG) {
    throw new Error(
      `Unsupported migration repair tag: ${options.tag}. Only ${SUPPORTED_TAG} has a reviewed schema attestation.`,
    );
  }

  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) throw new Error("DATABASE_URL is required");

  const manifest = readMigrationManifest(
    resolve(process.cwd(), "migrations"),
  );
  const target = manifest.find((migration) => migration.tag === options.tag);
  if (!target) {
    throw new Error(`Migration ${options.tag} is not present in the journal`);
  }

  const pool = new pg.Pool({
    connectionString: databaseUrl,
    max: 1,
    application_name: "ventureguide-migration-history-repair",
    connectionTimeoutMillis: 10_000,
  });
  const client = await pool.connect();
  let transactionOpen = false;

  try {
    await client.query("BEGIN");
    transactionOpen = true;
    await client.query(
      `SELECT pg_advisory_xact_lock(hashtext($1))`,
      [ADVISORY_LOCK_KEY],
    );

    const applied = await readAppliedMigrations(client);
    const missing = findMissingMigrations(manifest, applied);
    const history = classifyMigrationHistory(manifest, applied);

    if (history.rewritten.length > 0) {
      throw new Error(
        `Refusing repair because these migrations were rewritten after being applied: ${history.rewritten.map((migration) => migration.tag).join(", ")}`,
      );
    }

    // Unrelated gaps are surfaced even when the requested tag is already
    // recorded, so an "already-recorded" result cannot mask them.
    const unexpectedGaps = history.historicalGaps.filter(
      (migration) => migration.tag !== target.tag,
    );
    if (unexpectedGaps.length > 0) {
      throw new Error(
        `Refusing repair because other historical gaps require investigation: ${unexpectedGaps.map((migration) => migration.tag).join(", ")}`,
      );
    }

    if (!missing.some((migration) => migration.tag === target.tag)) {
      await client.query("ROLLBACK");
      transactionOpen = false;
      console.log(
        JSON.stringify({
          ok: true,
          mode: options.apply ? "apply" : "dry-run",
          tag: target.tag,
          status: "already-recorded",
          pendingTailMigrations: history.pending.map((migration) => migration.tag),
        }),
      );
      return;
    }

    const latestApplied = applied.reduce(
      (latest, migration) => Math.max(latest, migration.createdAt),
      0,
    );
    if (latestApplied < target.when) {
      throw new Error(
        `${target.tag} is a pending tail migration, not a historical gap. Run the normal migration job instead.`,
      );
    }

    const conflictingTimestamp = await client.query<{ hash: string }>(
      `SELECT hash
       FROM drizzle.__drizzle_migrations
       WHERE created_at = $1
       LIMIT 1`,
      [target.when],
    );
    if (
      conflictingTimestamp.rows[0] &&
      conflictingTimestamp.rows[0].hash !== target.hash
    ) {
      throw new Error(
        `${target.tag} timestamp is already associated with a different migration hash`,
      );
    }

    const schemaErrors = validateStripeEventsSchema(
      await readStripeEventsSchema(client),
    );
    if (schemaErrors.length > 0) {
      throw new Error(
        `Schema attestation failed; no migration record was written: ${schemaErrors.join("; ")}`,
      );
    }

    if (!options.apply) {
      await client.query("ROLLBACK");
      transactionOpen = false;
      console.log(
        JSON.stringify({
          ok: true,
          mode: "dry-run",
          tag: target.tag,
          status: "repair-required",
          schemaAttested: true,
          pendingTailMigrations: missing
            .filter((migration) => migration.when > latestApplied)
            .map((migration) => migration.tag),
        }),
      );
      return;
    }

    await client.query(
      `INSERT INTO drizzle.__drizzle_migrations (hash, created_at)
       VALUES ($1, $2)`,
      [target.hash, target.when],
    );
    const remaining = findMissingMigrations(
      manifest,
      await readAppliedMigrations(client),
    );
    if (remaining.some((migration) => migration.tag === target.tag)) {
      throw new Error(`Failed to verify the ${target.tag} bookkeeping repair`);
    }

    await client.query("COMMIT");
    transactionOpen = false;
    console.log(
      JSON.stringify({
        ok: true,
        mode: "apply",
        tag: target.tag,
        status: "repaired",
        schemaAttested: true,
        pendingTailMigrations: remaining.map((migration) => migration.tag),
      }),
    );
  } catch (error) {
    if (transactionOpen) await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((error) => {
  console.error(
    JSON.stringify({
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    }),
  );
  process.exit(1);
});
