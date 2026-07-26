import { describe, expect, it } from "vitest";
import { parseProductionRedisUrl } from "../server/lib/production-config";

describe("production Redis configuration", () => {
  it("accepts a private TLS Redis URL", () => {
    const parsed = parseProductionRedisUrl(
      "rediss://service-user:encoded-password@redis.internal:6379",
    );
    expect(parsed.protocol).toBe("rediss:");
    expect(parsed.hostname).toBe("redis.internal");
  });

  it("rejects plaintext Redis transport", () => {
    expect(() =>
      parseProductionRedisUrl("redis://redis.internal:6379"),
    ).toThrow(/must use rediss/i);
  });

  it("rejects loopback Redis endpoints", () => {
    expect(() =>
      parseProductionRedisUrl("rediss://localhost:6379"),
    ).toThrow(/loopback/i);
  });

  it("rejects malformed values without exposing them", () => {
    expect(() => parseProductionRedisUrl("not a redis url")).toThrow(
      /valid URL/i,
    );
  });
});

