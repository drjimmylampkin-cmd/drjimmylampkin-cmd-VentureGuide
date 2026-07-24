#!/usr/bin/env tsx
import { randomUUID } from "crypto";
import { eq } from "drizzle-orm";
import { db } from "../server/db";
import { jobs } from "@shared/schema";
import { recoverStaleRunningJobs } from "../server/services/job-operations.service";
import { registerJobHandler, runDueJobsOnce } from "../server/workers/job-runner";

const retryJobId = randomUUID();
const staleJobId = randomUUID();
const type = `smoke.retry.${retryJobId}`;
let calls = 0;

registerJobHandler(type, async () => {
  calls += 1;
  if (calls === 1) throw new Error("intentional first-attempt failure");
  return { verified: true, calls };
});

try {
  await db.insert(jobs).values({
    id: retryJobId,
    type,
    status: "queued",
    payload: {},
    attempts: 0,
    maxAttempts: 2,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  await runDueJobsOnce(1, { allowedTypes: [type], concurrency: 1, timeoutMs: 10_000 });
  const [afterFailure] = await db.select().from(jobs).where(eq(jobs.id, retryJobId));
  if (!afterFailure || afterFailure.status !== "queued" || afterFailure.attempts !== 1) {
    throw new Error(`Retry assertion failed: ${JSON.stringify(afterFailure)}`);
  }

  await runDueJobsOnce(1, { allowedTypes: [type], concurrency: 1, timeoutMs: 10_000 });
  const [afterSuccess] = await db.select().from(jobs).where(eq(jobs.id, retryJobId));
  if (!afterSuccess || afterSuccess.status !== "completed" || afterSuccess.attempts !== 2) {
    throw new Error(`Completion assertion failed: ${JSON.stringify(afterSuccess)}`);
  }

  await db.insert(jobs).values({
    id: staleJobId,
    type: "smoke.stale",
    status: "running",
    payload: {},
    attempts: 1,
    maxAttempts: 3,
    createdAt: new Date(Date.now() - 120_000),
    updatedAt: new Date(Date.now() - 120_000),
  });

  const recovered = await recoverStaleRunningJobs(30_000);
  const [afterRecovery] = await db.select().from(jobs).where(eq(jobs.id, staleJobId));
  if (recovered < 1 || !afterRecovery || afterRecovery.status !== "queued") {
    throw new Error(`Recovery assertion failed: ${JSON.stringify(afterRecovery)}`);
  }

  console.log(
    JSON.stringify({
      ok: true,
      retry: { attempts: afterSuccess.attempts, status: afterSuccess.status },
      restartRecovery: { recovered, status: afterRecovery.status },
    }),
  );
} finally {
  await db.delete(jobs).where(eq(jobs.id, retryJobId));
  await db.delete(jobs).where(eq(jobs.id, staleJobId));
}
