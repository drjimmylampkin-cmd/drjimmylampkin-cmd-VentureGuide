import { existsSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { getPrivilegedDb, getPrivilegedPool, pool } from "../db";
import {
  migrationHistoryError,
  readMigrationManifest,
  type AppliedMigrationRecord,
} from "./migration-history";
import { captureException, captureMessage } from "./observability";

function migrationsFolder(): string {
  return resolve(process.cwd(), "migrations");
}

async function readAppliedMigrations(): Promise<AppliedMigrationRecord[]> {
  const result = await pool.query<{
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

export async function verifyProductionSchema(): Promise<void> {
  const folder = migrationsFolder();
  if (!existsSync(folder)) {
    throw new Error(`Migrations folder not found at ${folder}`);
  }
  const manifest = readMigrationManifest(folder);
  const applied = await readAppliedMigrations();
  const historyError = migrationHistoryError(manifest, applied);
  if (historyError) throw historyError;

  captureMessage(
    "info",
    "migrations",
    "Database migration history and schema compatibility verified",
    {
      expected: manifest.length,
      applied: applied.length,
      latest: manifest.at(-1)?.tag,
    },
  );
}

/**
 * Apply pending Drizzle migrations only from an explicit migration process.
 * Production web and worker replicas verify compatibility but do not mutate
 * the schema during startup.
 */
export async function applyPendingMigrations(
  options: { force?: boolean } = {},
): Promise<void> {
  const folder = migrationsFolder();
  if (!existsSync(folder)) {
    throw new Error(`Migrations folder not found at ${folder}`);
  }
  const manifest = readMigrationManifest(folder);

  const shouldMigrate =
    options.force ||
    process.env.NODE_ENV !== "production" ||
    process.env.RUN_MIGRATIONS_IN_APP === "true";

  if (!shouldMigrate) {
    await verifyProductionSchema();
    return;
  }

  const start = Date.now();
  // DDL runs as the connection owner: the runtime role has no schema privileges.
  const client = await getPrivilegedPool().connect();
  try {
    await client.query(
      "SELECT pg_advisory_lock(hashtext('ventureguide.schema.migrations'))",
    );
    await migrate(getPrivilegedDb(), { migrationsFolder: folder });
    await verifyProductionSchema();
    captureMessage("info", "migrations", "Drizzle migrations applied", {
      durationMs: Date.now() - start,
      files: readdirSync(folder).filter((name) => name.endsWith(".sql")).length,
      latest: manifest.at(-1)?.tag,
    });
  } catch (error) {
    captureException(error, "migrations.failed", {
      durationMs: Date.now() - start,
    });
    throw error;
  } finally {
    await client
      .query(
        "SELECT pg_advisory_unlock(hashtext('ventureguide.schema.migrations'))",
      )
      .catch(() => undefined);
    client.release();
  }
}
