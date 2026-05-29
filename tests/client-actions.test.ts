/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildOutboundUrl,
  getAnonymousKey,
  trackAction,
} from "../client/src/lib/actions";

describe("buildOutboundUrl", () => {
  it("encodes targetType + url + optional attribution", () => {
    const url = buildOutboundUrl({
      targetType: "partner",
      targetId: 42,
      url: "https://partner.example/landing",
      placement: "card",
      campaign: "spring",
      source: "partners",
    });

    expect(url.startsWith("/api/actions/outbound?")).toBe(true);
    const params = new URL(url, "http://localhost").searchParams;
    expect(params.get("targetType")).toBe("partner");
    expect(params.get("targetId")).toBe("42");
    expect(params.get("url")).toBe("https://partner.example/landing");
    expect(params.get("placement")).toBe("card");
    expect(params.get("campaign")).toBe("spring");
    expect(params.get("source")).toBe("partners");
  });

  it("omits optional fields when not supplied", () => {
    const url = buildOutboundUrl({
      targetType: "link",
      url: "https://example.com/",
    });
    const params = new URL(url, "http://localhost").searchParams;
    expect(params.get("placement")).toBeNull();
    expect(params.get("campaign")).toBeNull();
    expect(params.get("source")).toBeNull();
    expect(params.get("targetId")).toBeNull();
  });
});

describe("getAnonymousKey", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("persists a stable key across calls", () => {
    const a = getAnonymousKey();
    const b = getAnonymousKey();
    expect(a).toBe(b);
    expect(window.localStorage.getItem("vg_anonymous_key")).toBe(a);
  });
});

describe("trackAction", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("posts the action with anonymous-key + path metadata", async () => {
    const fetchMock = vi.fn(async () => ({ ok: true, status: 201 }) as Response);
    vi.stubGlobal("fetch", fetchMock);

    await trackAction({
      actionType: "button_click",
      targetType: "button",
      targetId: "pricing-cta",
      source: "pricing",
      metadata: { variant: "a" },
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/actions/track");
    expect(init.method).toBe("POST");
    const body = JSON.parse(init.body as string);
    expect(body.actionType).toBe("button_click");
    expect(body.targetType).toBe("button");
    expect(body.metadata.variant).toBe("a");
    expect(body.metadata.href).toBeDefined();
    expect((init.headers as Record<string, string>)["x-anonymous-key"]).toBeTruthy();
  });

  it("never throws when the fetch rejects", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("network down");
      }),
    );
    await expect(
      trackAction({ actionType: "button_click", targetType: "button" }),
    ).resolves.toBeUndefined();
  });
});
