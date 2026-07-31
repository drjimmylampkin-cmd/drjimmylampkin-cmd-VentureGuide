import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../server/db", () => {
  const empty = {
    from: () => ({
      where: () => ({
        orderBy: () => ({
          async limit() {
            return [];
          },
        }),
      }),
    }),
  };
  // claimDueJobs leases jobs through the pool directly, so the mock has to
  // provide a client that yields an empty batch.
  const client = {
    query: async () => ({ rows: [], rowCount: 0 }),
    release: () => {},
  };
  return {
    db: { select: () => empty },
    pool: { connect: async () => client },
  };
});

import {
  registerJobHandler,
  runDueJobsOnce,
} from "../server/workers/job-runner";

describe("worker job runner", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 0 when the queued batch is empty", async () => {
    const processed = await runDueJobsOnce();
    expect(processed).toBe(0);
  });

  it("registers handlers without throwing", () => {
    expect(() =>
      registerJobHandler("test.example", async () => ({ ok: true })),
    ).not.toThrow();
  });
});
