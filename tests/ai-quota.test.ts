import { beforeEach, describe, expect, it, vi } from "vitest";

process.env.DATABASE_URL ??=
  "postgresql://postgres:postgres@localhost:5432/ventureguide_test";

vi.mock("../server/db", () => ({
  db: {
    select: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
  },
}));

vi.mock("@shared/schema", () => ({
  aiUsageQuotas: {
    id: "id",
    userId: "userId",
    period: "period",
    usedRequests: "usedRequests",
    usedTokens: "usedTokens",
    maxRequests: "maxRequests",
    maxTokens: "maxTokens",
  },
}));

vi.mock("drizzle-orm", () => ({
  and: (...args: unknown[]) => ({ and: args }),
  eq: (col: string, val: unknown) => ({ eq: [col, val] }),
  sql: (...args: unknown[]) => ({ sql: args }),
}));

import { db } from "../server/db";
import {
  checkAiQuota,
  currentQuotaPeriod,
  reserveAiQuota,
} from "../server/services/ai/ai-quota.service";

function mockExistingQuota(quota: unknown) {
  vi.mocked(db.select).mockReturnValue({
    from: vi.fn().mockReturnValue({
      where: vi.fn().mockReturnValue({
        limit: vi.fn().mockResolvedValue([quota]),
      }),
    }),
  } as any);
}

function mockConditionalUpdate(rows: unknown[]) {
  const returning = vi.fn().mockResolvedValue(rows);
  vi.mocked(db.update).mockReturnValue({
    set: vi.fn().mockReturnValue({
      where: vi.fn().mockReturnValue({ returning }),
    }),
  } as any);
  return returning;
}

describe("ai quota service", () => {
  beforeEach(() => vi.clearAllMocks());

  it("derives a YYYY-MM-DD period key", () => {
    expect(currentQuotaPeriod(new Date("2026-06-02T10:00:00Z"))).toBe(
      "2026-06-02",
    );
  });

  it("allows a request when under the limits", async () => {
    mockExistingQuota({
      maxRequests: 200,
      maxTokens: 500000,
      usedRequests: 1,
      usedTokens: 10,
    });
    const result = await checkAiQuota("user-1");
    expect(result.allowed).toBe(true);
  });

  it("blocks when the request quota is exhausted", async () => {
    mockExistingQuota({
      maxRequests: 5,
      maxTokens: 500000,
      usedRequests: 5,
      usedTokens: 10,
    });
    const result = await checkAiQuota("user-1");
    expect(result.allowed).toBe(false);
    expect(result.reason).toMatch(/request quota exceeded/i);
  });

  it("blocks when the token quota is exhausted", async () => {
    mockExistingQuota({
      maxRequests: 200,
      maxTokens: 100,
      usedRequests: 1,
      usedTokens: 100,
    });
    const result = await checkAiQuota("user-1");
    expect(result.allowed).toBe(false);
    expect(result.reason).toMatch(/token quota exceeded/i);
  });

  it("reserves a request slot with a single conditional update", async () => {
    mockExistingQuota({
      maxRequests: 200,
      maxTokens: 500000,
      usedRequests: 1,
      usedTokens: 10,
    });
    const returning = mockConditionalUpdate([
      { maxRequests: 200, maxTokens: 500000, usedRequests: 2, usedTokens: 10 },
    ]);

    const reservation = await reserveAiQuota("user-1");

    expect(reservation.reserved).toBe(true);
    expect(reservation.quota?.usedRequests).toBe(2);
    expect(returning).toHaveBeenCalledTimes(1);
  });

  it("refuses to reserve when the conditional update matches no row", async () => {
    mockExistingQuota({
      maxRequests: 5,
      maxTokens: 500000,
      usedRequests: 5,
      usedTokens: 10,
    });
    mockConditionalUpdate([]);

    const reservation = await reserveAiQuota("user-1");

    expect(reservation.reserved).toBe(false);
    expect(reservation.reason).toMatch(/request quota exceeded/i);
  });
});
