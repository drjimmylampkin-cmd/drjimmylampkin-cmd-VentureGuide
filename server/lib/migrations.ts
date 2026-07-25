import { createHash } from "node:crypto";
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

function expectedMigrationHashes(folder: string): string[] {
  const journalPath = resolve(folder, "meta", "_journal.json");
  const journal = JSON.parse(readFileSync(journalPath, "utf8")) as MigrationJournal;
  return journal.entries.map((entry) => {
    const file = resolve(folder, `${entry.tag}.sql`);
    if (!existsSync(file)) throw new Error(`Migration file is missing: ${file}`);
    return createHash("sha256").update(readFileSync(file)).digest("hex");
  });
}

export async function verifyProductionSchema(): Promise<void> {
  const folder = migrationsFolder();
  if (!existsSync(folder)) {
    throw new Error(`Migrations folder not found at ${folder}`);
  }
  const expected = expectedMigrationHashes(folder);
  const result = await pool.query<{ hash: string }>(
    `SELECT hash FROM drizzle.__drizzle_migrations ORDER BY created_at ASC`,
  );
  const applied = new Set(result.rows.map((row) => row.hash));
  const missing = expected.filter((hash) => !applied.has(hash));
  if (missing.length > 0) {
    throw new Error(
      `Database schema is behind the application release: ${missing.length} migration(s) are not applied`,
    );
  }
  captureMessage("info", "migrations", "Database schema compatibility verified", {
    expected: expected.length,
    applied: applied.size,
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
  if (!existsSync(folder)) {
    throw new Error(`Migrations folder not found at ${folder}`);
  }

  const shouldMigrate =
    options.force ||
    process.env.NODE_ENV !== "production" ||
    process.env.RUN_MIGRATIONS_IN_APP === "true";

  if (!shouldMigrate) {
    await verifyProductionSchema();
    return;
  }

  const start = Date.now();
  try {
    await migrate(db, { migrationsFolder: folder });
    captureMessage("info", "migrations", "Drizzle migrations applied", {
      durationMs: Date.now() - start,
      files: readdirSync(folder).filter((name) => name.endsWith(".sql")).length,
    });
  } catch (error) {
    captureException(error, "migrations.failed", {
      durationMs: Date.now() - start,
    });
    throw error;
  }
}
