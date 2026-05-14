import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { db } from "../db";
import { captureException, captureMessage } from "./observability";

/**
 * Apply pending Drizzle SQL migrations from ./migrations.
 *
 * Resolves the folder relative to process.cwd() so it works in both:
 *   - dev:  `tsx server/index.ts` started from the repo root
 *   - prod: `node dist/index.cjs` started from /app (where Dockerfile
 *           COPYs the migrations/ directory alongside dist/).
 *
 * Throws on failure so k8s readiness probes hold traffic until the
 * schema is current.
 */
export async function applyPendingMigrations(): Promise<void> {
  const migrationsFolder = resolve(process.cwd(), "migrations");

  if (!existsSync(migrationsFolder)) {
    captureMessage(
      "warn",
      "migrations",
      `Skipping migrations: folder not found at ${migrationsFolder}`,
    );
    return;
  }

  const start = Date.now();
  try {
    await migrate(db, { migrationsFolder });
    captureMessage("info", "migrations", "Drizzle migrations up to date", {
      durationMs: Date.now() - start,
    });
  } catch (error) {
    captureException(error, "migrations.failed", {
      durationMs: Date.now() - start,
    });
    throw error;
  }
}
