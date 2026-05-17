import { describe, expect, it, vi, beforeEach } from "vitest";

// Mock the DB and observability so planRetentionReminders is pure.
vi.mock("../server/db", () => ({
  db: {
    select: vi.fn(),
    insert: vi.fn(),
  },
}));

vi.mock("../server/lib/observability", () => ({
  captureMessage: vi.fn(),
  captureException: vi.fn(),
}));

import { db } from "../server/db";
import { planRetentionReminders } from "../server/services/retention";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("planRetentionReminders", () => {
  it("plans the BOI filing 90 days out for any user", async () => {
    // Empty state row — should still produce the BOI + registered-agent reminders.
    vi.mocked(db.select).mockReturnValue({
      from: () => ({
        where: () => ({
          limit: () => Promise.resolve([]),
        }),
      }),
    } as unknown as ReturnType<typeof db.select>);

    const today = new Date("2026-06-01T00:00:00Z");
    const planned = await planRetentionReminders({
      userId: "u1",
      stateAbbr: "NV",
      completionDate: today,
    });
    expect(planned.find((p) => p.requirementType === "boi_initial")).toBeDefined();
    expect(planned.find((p) => p.requirementType === "registered_agent_renewal")).toBeDefined();
  });

  it("adds the annual report when the state has a due date", async () => {
    vi.mocked(db.select).mockReturnValue({
      from: () => ({
        where: () => ({
          limit: () =>
            Promise.resolve([
              {
                stateAbbr: "DE",
                stateName: "Delaware",
                annualReportFee: 300,
                annualReportDueDate: "March 1",
                franchiseTaxInfo: "None",
              },
            ]),
        }),
      }),
    } as unknown as ReturnType<typeof db.select>);

    const planned = await planRetentionReminders({
      userId: "u2",
      stateAbbr: "DE",
      completionDate: new Date("2026-06-01T00:00:00Z"),
    });
    const annual = planned.find((p) => p.requirementType === "annual_report");
    expect(annual).toBeDefined();
    // March 1 of next year (since June 1 has passed March 1).
    expect(annual!.dueDate.getFullYear()).toBe(2027);
    expect(annual!.dueDate.getMonth()).toBe(2); // 0-indexed: March
  });

  it("adds a franchise-tax reminder when one is set", async () => {
    vi.mocked(db.select).mockReturnValue({
      from: () => ({
        where: () => ({
          limit: () =>
            Promise.resolve([
              {
                stateAbbr: "DE",
                stateName: "Delaware",
                annualReportFee: null,
                annualReportDueDate: null,
                franchiseTaxInfo: "Due June 1 annually for LLCs.",
              },
            ]),
        }),
      }),
    } as unknown as ReturnType<typeof db.select>);

    const planned = await planRetentionReminders({
      userId: "u3",
      stateAbbr: "DE",
      completionDate: new Date("2026-01-15T00:00:00Z"),
    });
    expect(
      planned.find((p) => p.requirementType === "franchise_tax"),
    ).toBeDefined();
  });
});
