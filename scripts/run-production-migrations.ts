#!/usr/bin/env tsx
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { applyPendingMigrations, verifyProductionSchema } from "../server/lib/migrations";
import { endPrivilegedPool, pool } from "../server/db";

async function main(): Promise<void> {
  const releaseSha = process.env.RELEASE_SHA ?? process.env.GITHUB_SHA ?? "unknown";
  const startedAt = new Date();
  let status: "succeeded" | "failed" = "succeeded";
  let errorMessage: string | undefined;

  try {
    await applyPendingMigrations({ force: true });
    await verifyProductionSchema();
  } catch (error) {
    status = "failed";
    errorMessage = error instanceof Error ? error.message : String(error);
  }

  const artifact = {
    releaseSha,
    status,
    startedAt: startedAt.toISOString(),
    completedAt: new Date().toISOString(),
    durationMs: Date.now() - startedAt.getTime(),
    error: errorMessage,
  };
  const outputDirectory = resolve(process.cwd(), "migration-artifacts");
  await mkdir(outputDirectory, { recursive: true });
  await writeFile(
    resolve(outputDirectory, `migration-${releaseSha}.json`),
    `${JSON.stringify(artifact, null, 2)}\n`,
    "utf8",
  );
  console.log(JSON.stringify(artifact));
  await endPrivilegedPool();
  await pool.end();
  if (status === "failed") process.exit(1);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
