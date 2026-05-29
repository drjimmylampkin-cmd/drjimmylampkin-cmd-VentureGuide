import { describe, expect, it, vi } from "vitest";
import {
  verifyPublicUrl,
  verifyPublicUrls,
} from "../server/providers/source-verifier";

function ok(url: string, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    url,
  } as Response;
}

describe("source verifier — verifyPublicUrl", () => {
  it("rejects invalid URLs without making network calls", async () => {
    const fetchImpl = vi.fn();
    const result = await verifyPublicUrl(
      "not a url",
      fetchImpl as unknown as typeof fetch,
    );
    expect(result.verificationStatus).toBe("rejected");
    expect(result.error).toBe("Invalid URL");
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("rejects non-http(s) protocols", async () => {
    const fetchImpl = vi.fn();
    const result = await verifyPublicUrl(
      "ftp://example.com/foo",
      fetchImpl as unknown as typeof fetch,
    );
    expect(result.verificationStatus).toBe("rejected");
    expect(result.error).toBe("Unsupported URL protocol");
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("returns verified for a 200 HEAD response", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(ok("https://sba.gov/", 200));
    const result = await verifyPublicUrl(
      "https://sba.gov/",
      fetchImpl as unknown as typeof fetch,
    );
    expect(result.verificationStatus).toBe("verified");
    expect(result.statusCode).toBe(200);
    expect(result.verificationMethod).toBe("http_head");
  });

  it("falls back to GET when HEAD throws", async () => {
    const fetchImpl = vi
      .fn()
      .mockRejectedValueOnce(new Error("HEAD blocked"))
      .mockResolvedValueOnce(ok("https://irs.gov/", 200));
    const result = await verifyPublicUrl(
      "https://irs.gov/",
      fetchImpl as unknown as typeof fetch,
    );
    expect(result.verificationStatus).toBe("verified");
    expect(result.verificationMethod).toBe("http_get");
  });

  it("returns unverified when both HEAD and GET fail", async () => {
    const fetchImpl = vi
      .fn()
      .mockRejectedValueOnce(new Error("nope"))
      .mockRejectedValueOnce(new Error("still nope"));
    const result = await verifyPublicUrl(
      "https://broken.example.com/",
      fetchImpl as unknown as typeof fetch,
    );
    expect(result.verificationStatus).toBe("unverified");
    expect(result.error).toMatch(/still nope/);
  });

  it("returns unverified for a 404 HEAD response", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(ok("https://sba.gov/missing", 404));
    const result = await verifyPublicUrl(
      "https://sba.gov/missing",
      fetchImpl as unknown as typeof fetch,
    );
    expect(result.verificationStatus).toBe("unverified");
    expect(result.statusCode).toBe(404);
  });
});

describe("source verifier — verifyPublicUrls", () => {
  it("returns one result per input URL", async () => {
    const fetchImpl = vi.fn(async (url: string) => ok(url, 200));
    const results = await verifyPublicUrls(
      ["https://a.example.com/", "https://b.example.com/"],
      { fetchImpl: fetchImpl as unknown as typeof fetch },
    );
    expect(results).toHaveLength(2);
    expect(results.every((r) => r.verificationStatus === "verified")).toBe(
      true,
    );
  });
});
