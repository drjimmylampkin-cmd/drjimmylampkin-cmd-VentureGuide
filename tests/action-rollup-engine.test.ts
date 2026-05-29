import { describe, expect, it } from "vitest";
import { getBucketRange } from "../server/engines/actions/action-rollup-engine";

describe("getBucketRange — UTC bucket boundaries", () => {
  const now = new Date("2026-05-29T13:42:17.123Z");

  it("hour bucket starts on the hour and ends one hour later", () => {
    const { bucketStart, bucketEnd } = getBucketRange({
      granularity: "hour",
      now,
    });
    expect(bucketStart.toISOString()).toBe("2026-05-29T13:00:00.000Z");
    expect(bucketEnd.toISOString()).toBe("2026-05-29T14:00:00.000Z");
  });

  it("day bucket starts at midnight UTC and ends 24h later", () => {
    const { bucketStart, bucketEnd } = getBucketRange({
      granularity: "day",
      now,
    });
    expect(bucketStart.toISOString()).toBe("2026-05-29T00:00:00.000Z");
    expect(bucketEnd.toISOString()).toBe("2026-05-30T00:00:00.000Z");
  });

  it("week bucket starts on Sunday UTC and ends 7 days later", () => {
    // 2026-05-29 is a Friday; the prior Sunday is 2026-05-24.
    const { bucketStart, bucketEnd } = getBucketRange({
      granularity: "week",
      now,
    });
    expect(bucketStart.toISOString()).toBe("2026-05-24T00:00:00.000Z");
    expect(bucketEnd.toISOString()).toBe("2026-05-31T00:00:00.000Z");
  });

  it("month bucket starts on the 1st UTC and ends on the next 1st", () => {
    const { bucketStart, bucketEnd } = getBucketRange({
      granularity: "month",
      now,
    });
    expect(bucketStart.toISOString()).toBe("2026-05-01T00:00:00.000Z");
    expect(bucketEnd.toISOString()).toBe("2026-06-01T00:00:00.000Z");
  });

  it("month boundary rolls year correctly", () => {
    const dec = new Date("2026-12-15T05:00:00.000Z");
    const { bucketStart, bucketEnd } = getBucketRange({
      granularity: "month",
      now: dec,
    });
    expect(bucketStart.toISOString()).toBe("2026-12-01T00:00:00.000Z");
    expect(bucketEnd.toISOString()).toBe("2027-01-01T00:00:00.000Z");
  });

  it("returns a half-open range — bucketEnd is strictly after bucketStart", () => {
    for (const granularity of ["hour", "day", "week", "month"] as const) {
      const { bucketStart, bucketEnd } = getBucketRange({ granularity, now });
      expect(bucketEnd.getTime()).toBeGreaterThan(bucketStart.getTime());
    }
  });
});
