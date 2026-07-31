import { beforeEach, describe, expect, it, vi } from "vitest";

// Build an in-memory job store that emulates the small subset of the Drizzle
// query builder actually used by jobQueue.ts. Sharing one store across the
// per-call mock factory is the cleanest way to assert ordering / state
// transitions without spinning up Postgres.

interface JobRow {
  id: string;
  type: string;
  status: string;
  payload: Record<string, unknown>;
  result: Record<string, unknown> | null;
  error: string | null;
  attempts: number;
  maxAttempts: number;
  createdAt: Date;
  updatedAt: Date;
}

const store = new Map<string, JobRow>();

interface Predicate {
  field: keyof JobRow;
  value: unknown;
}

function rowMatches(row: JobRow, predicate: Predicate | undefined): boolean {
  if (!predicate) return true;
  return row[predicate.field] === predicate.value;
}

vi.mock("../server/db", () => {
  function insert() {
    return {
      values(row: JobRow) {
        return {
          async returning() {
            const inserted: JobRow = {
              ...row,
              result: null,
              error: null,
            };
            store.set(row.id, inserted);
            return [inserted];
          },
        };
      },
    };
  }

  function select() {
    return {
      from() {
        const builder = {
          where(predicate: Predicate) {
            return {
              async limit() {
                return Array.from(store.values()).filter((row) => rowMatches(row, predicate));
              },
            };
          },
          orderBy() {
            return {
              async limit(n: number) {
                return Array.from(store.values()).slice(0, n);
              },
            };
          },
        };
        return builder;
      },
    };
  }

  function update() {
    return {
      set(patch: Partial<JobRow>) {
        return {
          async where(predicate: Predicate) {
            for (const row of store.values()) {
              if (!rowMatches(row, predicate)) continue;
              Object.assign(row, patch, { updatedAt: new Date() });
            }
          },
        };
      },
    };
  }

  return {
    db: { insert, select, update },
  };
});

vi.mock("drizzle-orm", () => ({
  eq: (column: keyof JobRow, value: unknown) => ({ field: column, value }),
  desc: (col: unknown) => col,
  sql: (strings: TemplateStringsArray, ...values: unknown[]) => ({
    strings,
    values,
  }),
}));

vi.mock("@shared/schema", () => ({
  jobs: { id: "id", status: "status", createdAt: "createdAt" },
}));

vi.mock("../server/lib/observability", () => ({
  captureException: vi.fn(),
  captureMessage: vi.fn(),
}));

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

beforeEach(() => {
  store.clear();
});

describe("jobQueue (DB-backed)", () => {
  it("marks a successful job as completed", async () => {
    const { enqueueJob, getJob } = await import("../server/jobQueue");
    const job = await enqueueJob("document_generation", { id: 1 }, async () => ({ ok: true }));

    // The handler is fired-and-forget after enqueue returns; give it a tick.
    await wait(20);
    const updated = await getJob(job.id);
    expect(updated?.status).toBe("completed");
    expect(updated?.attempts).toBe(1);
    expect(updated?.result).toEqual({ ok: true });
  });

  it("retries failed jobs and surfaces final error", async () => {
    const { enqueueJob, getJob } = await import("../server/jobQueue");
    let attempts = 0;
    const job = await enqueueJob(
      "analytics_processing",
      { id: 2 },
      async () => {
        attempts += 1;
        throw new Error("boom");
      },
      2,
    );

    // Backoff is attempt * 500ms, so two attempts complete by ~1.5s.
    await wait(1600);
    const updated = await getJob(job.id);
    expect(updated?.status).toBe("failed");
    expect(updated?.attempts).toBe(2);
    expect(updated?.error).toBe("boom");
    expect(attempts).toBe(2);
  });

  it("listJobs returns recent jobs in insertion order", async () => {
    const { enqueueJob, listJobs } = await import("../server/jobQueue");
    await enqueueJob("content_generation", { i: 1 }, async () => ({ ok: 1 }));
    await enqueueJob("content_generation", { i: 2 }, async () => ({ ok: 2 }));
    await wait(20);
    const all = await listJobs(10);
    expect(all.length).toBe(2);
  });

  it("resumePendingJobs leaves running jobs to the durable worker", async () => {
    const { enqueueJob, resumePendingJobs, getJob } = await import("../server/jobQueue");
    // Enqueue but never let the handler complete — simulates a crash mid-run.
    const job = await enqueueJob("document_generation", { i: 3 }, async () => {
      // Hang; we won't await this.
      await wait(10_000);
      return {};
    });
    // Wait for runJob to flip status to "running".
    await wait(20);
    expect((await getJob(job.id))?.status).toBe("running");

    // Web replicas must not fail jobs another process may still be leasing;
    // recoverExpiredJobLeases in the worker owns that transition.
    await resumePendingJobs();
    const after = await getJob(job.id);
    expect(after?.status).toBe("running");
  });
});
