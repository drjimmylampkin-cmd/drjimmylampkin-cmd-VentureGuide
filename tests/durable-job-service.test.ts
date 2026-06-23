import { describe, expect, it, vi } from "vitest";

vi.mock("../server/db", () => {
  const insertedRows: unknown[] = [];
  const db = {
    insert: vi.fn(() => ({
      values: (values: Record<string, unknown>) => ({
        returning: () => {
          insertedRows.push(values);
          return Promise.resolve([values]);
        },
      }),
    })),
    __insertedRows: insertedRows,
  };
  return { db };
});

import { enqueueDurableJob } from "../server/services/durable-job.service";

describe("enqueueDurableJob", () => {
  it("inserts a queued job row with a generated id and the supplied type/payload", async () => {
    const row = await enqueueDurableJob({
      type: "workflow.funding_readiness",
      payload: { input: { stateAbbr: "TX" }, shadowMl: true },
    });

    expect(row.type).toBe("workflow.funding_readiness");
    expect(row.status).toBe("queued");
    expect(row.attempts).toBe(0);
    expect(row.maxAttempts).toBe(3);
    expect(typeof row.id).toBe("string");
    expect(row.id.length).toBeGreaterThan(0);
  });

  it("respects custom maxAttempts", async () => {
    const row = await enqueueDurableJob({
      type: "workflow.business_launch",
      payload: {},
      maxAttempts: 7,
    });
    expect(row.maxAttempts).toBe(7);
  });
});
