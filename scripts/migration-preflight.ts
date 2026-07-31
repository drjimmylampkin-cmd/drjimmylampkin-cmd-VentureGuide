#!/usr/bin/env tsx
import { resolve } from "node:path";
import pg from "pg";
import {
  classifyMigrationHistory,
  readMigrationManifest,
} from "../server/lib/migration-history";

/**
 * Read-only migration preflight. Reports which journal entries are pending,
 * missing from history, or rewritten after they were applied, so a release can
 * be blocked before any migration SQL runs.
 */
async function main(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) throw new Error("DATABASE_URL is required");

  const manifest = readMigrationManifest(resolve(process.cwd(), "migrations"));
  const pool = new pg.Pool({
    connectionString: databaseUrl,
    max: 1,
    application_name: "ventureguide-migration-preflight",
    connectionTimeoutMillis: 10_000,
  });

  try {
    const tableExists = await pool.query<{ exists: boolean }>(
      `SELECT to_regclass('drizzle.__drizzle_migrations') IS NOT NULL AS exists`,
    );
    const applied = tableExists.rows[0]?.exists
      ? (
          await pool.query<{ hash: string; created_at: string | number }>(
            `SELECT hash, created_at FROM drizzle.__drizzle_migrations ORDER BY created_at ASC`,
          )
        ).rows.map((row) => ({
          hash: row.hash,
          createdAt: Number(row.created_at),
        }))
      : [];

    const history = classifyMigrationHistory(manifest, applied);
    console.log(
      JSON.stringify(
        {
          ok: history.rewritten.length === 0 && history.historicalGaps.length === 0,
          journalEntries: manifest.length,
          appliedRecords: applied.length,
          pending: history.pending.map((entry) => entry.tag),
          historicalGaps: history.historicalGaps.map((entry) => entry.tag),
          rewritten: history.rewritten.map((entry) => entry.tag),
        },
        null,
        2,
      ),
    );

    if (history.rewritten.length > 0 || history.historicalGaps.length > 0) {
      process.exitCode = 1;
    }
  } finally {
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
