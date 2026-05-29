/**
 * @vitest-environment jsdom
 *
 * Tests the client API request helper so the envelope-migration logic
 * stays correct: new {ok,data,meta} responses get flattened to the
 * legacy {data,meta} shape so existing call sites work unchanged, and
 * the error parser still handles both legacy and new error envelopes.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { documentsApi, wizardApi } from "../client/src/lib/api";

function mockFetch(response: {
  status?: number;
  body?: unknown;
  ok?: boolean;
}) {
  const status = response.status ?? 200;
  const ok = response.ok ?? (status >= 200 && status < 300);
  const fetchMock = vi.fn(async () =>
    ({
      ok,
      status,
      statusText: ok ? "OK" : "Error",
      json: async () => response.body,
    }) as Response,
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("client api unwrap behaviour", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("flattens the new {ok,data,meta} envelope to {data,meta}", async () => {
    mockFetch({
      body: {
        ok: true,
        data: [{ id: 1, title: "x" }],
        meta: { requestId: "req_1", timestamp: "2026-05-29T00:00:00Z" },
      },
    });

    const response = await wizardApi.listDocuments();

    expect(response.data).toEqual([{ id: 1, title: "x" }]);
    expect((response as { meta?: { requestId?: string } }).meta?.requestId).toBe(
      "req_1",
    );
  });

  it("passes the legacy {data} envelope through unchanged", async () => {
    mockFetch({
      body: { data: [{ id: 9 }] },
    });

    const response = await documentsApi.listTypes();
    expect(response.data).toEqual([{ id: 9 }]);
  });

  it("parses the legacy string error envelope", async () => {
    mockFetch({
      status: 400,
      body: { error: "Bad inputs" },
    });

    await expect(documentsApi.listTypes()).rejects.toThrow(/400: Bad inputs/);
  });

  it("parses the new {ok:false, error:{message}} envelope", async () => {
    mockFetch({
      status: 404,
      body: {
        ok: false,
        error: { code: "NOT_FOUND", message: "Not here" },
        meta: { timestamp: "now" },
      },
    });

    await expect(wizardApi.listDocuments()).rejects.toThrow(/404: Not here/);
  });
});
