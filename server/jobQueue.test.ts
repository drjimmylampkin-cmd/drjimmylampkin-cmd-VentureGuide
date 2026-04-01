import test from "node:test";
import assert from "node:assert/strict";
import { enqueueJob, getJob } from "./jobQueue";

test("enqueueJob completes successful jobs", async () => {
  const job = enqueueJob("document_generation", { id: 1 }, async () => ({ ok: true }));

  await new Promise((resolve) => setTimeout(resolve, 20));
  const updated = getJob(job.id);
  assert.ok(updated);
  assert.equal(updated.status, "completed");
});

test("enqueueJob retries failed jobs", async () => {
  let attempts = 0;
  const job = enqueueJob(
    "analytics_processing",
    { id: 2 },
    async () => {
      attempts += 1;
      throw new Error("boom");
    },
    2,
  );

  await new Promise((resolve) => setTimeout(resolve, 1200));
  const updated = getJob(job.id);
  assert.ok(updated);
  assert.equal(updated.status, "failed");
  assert.equal(updated.attempts, 2);
  assert.equal(attempts, 2);
});
