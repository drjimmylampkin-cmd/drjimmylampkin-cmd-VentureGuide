import { existsSync, readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { db, pool } from "../db";
import { captureException, captureMessage } from "./observability";

interface MigrationJournal {
  entries: Array<{ tag: string }>;
}

function migrationsFolder(): string {
  return resolve(process.cwd(), "migrations");
}

function readJournal(folder: string): MigrationJournal {
  const journalPath = resolve(folder, "meta", "_journal.json");
  if (!existsSync(journalPath)) throw new Error(`Migration journal is missing: ${journalPath}`);
  const journal = JSON.parse(readFileSync(journalPath, "utf8")) as MigrationJournal;
  for (const entry of journal.entries) {
    const file = resolve(folder, `${entry.tag}.sql`);
    if (!existsSync(file)) throw new Error(`Migration file is missing: ${file}`);
  }
  return journal;
}

export async function verifyProductionSchema(): Promise<void> {
  const folder = migrationsFolder();
  if (!existsSync(folder)) throw new Error(`Migrations folder not found at ${folder}`);
  const journal = readJournal(folder);

  const result = await pool.query<{ applied: number }>(
    `SELECT count(*)::int AS applied FROM drizzle.__drizzle_migrations`,
  );
  const applied = Number(result.rows[0]?.applied ?? 0);
  const expected = journal.entries.length;
  if (applied < expected) {
    throw new Error(
      `Database schema is behind the application release: expected ${expected} migrations, found ${applied}`,
    );
  }
  captureMessage("info", "migrations", "Database schema compatibility verified", {
    expected,
    applied,
    latest: journal.entries.at(-1)?.tag,
  });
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
  if (!existsSync(folder)) throw new Error(`Migrations folder not found at ${folder}`);
  const journal = readJournal(folder);

  const shouldMigrate =
    options.force ||
    process.env.NODE_ENV !== "production" ||
    process.env.RUN_MIGRATIONS_IN_APP === "true";

  if (!shouldMigrate) {
    await verifyProductionSchema();
    return;
  }

  const start = Date.now();
  const client = await pool.connect();
  try {
    await client.query("SELECT pg_advisory_lock(hashtext('ventureguide.schema.migrations'))");
    await migrate(db, { migrationsFolder: folder });
    await verifyProductionSchema();
    captureMessage("info", "migrations", "Drizzle migrations applied", {
      durationMs: Date.now() - start,
      files: readdirSync(folder).filter((name) => name.endsWith(".sql")).length,
      latest: journal.entries.at(-1)?.tag,
    });
  } catch (error) {
    captureException(error, "migrations.failed", {
      durationMs: Date.now() - start,
    });
    throw error;
  } finally {
    await client.query("SELECT pg_advisory_unlock(hashtext('ventureguide.schema.migrations'))").catch(() => undefined);
    client.release();
  }
}
