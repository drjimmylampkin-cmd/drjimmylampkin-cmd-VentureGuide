import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

process.env.DATABASE_URL ??=
  "postgresql://postgres:postgres@localhost:5432/ventureguide_test";

// Spy hooks for the service layer. The service is mocked end-to-end so
// the routes are testable without spinning up postgres.
const recordActionEventMock = vi.fn();
const recordOutboundLinkEventMock = vi.fn();

vi.mock("../server/services/action-event.service", () => ({
  recordActionEvent: (...args: unknown[]) => recordActionEventMock(...args),
  recordOutboundLinkEvent: (...args: unknown[]) =>
    recordOutboundLinkEventMock(...args),
}));

// Bypass DB lookups for target URL resolution; routes will fall through
// to the supplied `url` query param.
vi.mock("../server/db", () => ({
  db: {
    select: () => ({
      from: () => ({
        where: () => ({
          limit: () => Promise.resolve([]),
        }),
      }),
    }),
  },
}));

vi.mock("@shared/schema", () => ({
  partners: { id: "id", active: "active" },
  fundingOptions: { id: "id", active: "active" },
  resources: { id: "id", active: "active" },
}));

vi.mock("drizzle-orm", () => ({
  and: (...parts: unknown[]) => ({ and: parts }),
  eq: (col: unknown, value: unknown) => ({ eq: [col, value] }),
}));

vi.mock("../server/lib/observability", () => ({
  captureException: vi.fn(),
  captureMessage: vi.fn(),
}));

import { registerActionRoutes } from "../server/routes/actions";

function makeApp() {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    (req as express.Request & { requestId?: string }).requestId = "req_test";
    (req as express.Request & { session?: any }).session = {};
    next();
  });
  registerActionRoutes(app);
  return app;
}

describe("POST /api/actions/track", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects invalid bodies with 400", async () => {
    const response = await request(makeApp())
      .post("/api/actions/track")
      .send({ actionType: "did_a_thing", targetType: "button" });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(recordActionEventMock).not.toHaveBeenCalled();
  });

  it("records a valid action and returns 201 with the event id", async () => {
    recordActionEventMock.mockResolvedValueOnce({ id: "evt_1" });
    const response = await request(makeApp())
      .post("/api/actions/track")
      .send({
        actionType: "button_click",
        targetType: "button",
        targetId: "pricing-cta",
        source: "pricing",
      });
    expect(response.status).toBe(201);
    expect(response.body.data.id).toBe("evt_1");
    expect(response.body.data.accepted).toBe(true);
    expect(recordActionEventMock).toHaveBeenCalledTimes(1);
  });

  it("returns 202 (non-blocking) when the service swallows a DB failure", async () => {
    recordActionEventMock.mockResolvedValueOnce(null);
    const response = await request(makeApp())
      .post("/api/actions/track")
      .send({
        actionType: "button_click",
        targetType: "button",
      });
    expect(response.status).toBe(202);
    expect(response.body.data.accepted).toBe(false);
  });
});

describe("GET /api/actions/outbound", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    recordActionEventMock.mockResolvedValue({ id: "evt_1" });
    recordOutboundLinkEventMock.mockResolvedValue({ id: "out_1" });
  });

  it("rejects missing url with 400", async () => {
    const response = await request(makeApp()).get(
      "/api/actions/outbound?targetType=link",
    );
    expect(response.status).toBe(400);
  });

  it("blocks unallowlisted destinations and records the decision", async () => {
    const response = await request(makeApp()).get(
      "/api/actions/outbound?targetType=link&url=https%3A%2F%2Fmedium.com%2Fa",
    );
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("BAD_REQUEST");
    expect(recordOutboundLinkEventMock).toHaveBeenCalled();
    const outboundCall = recordOutboundLinkEventMock.mock.calls[0][0];
    expect(outboundCall.blocked).toBe(true);
    expect(outboundCall.destinationHost).toBe("medium.com");
  });

  it("blocks the javascript: protocol", async () => {
    const response = await request(makeApp()).get(
      "/api/actions/outbound?targetType=link&url=javascript%3Aalert(1)",
    );
    // URL with javascript: scheme will fail the validateOutboundUrl
    // safety check OR the zod url() check — either way, no redirect.
    expect([302]).not.toContain(response.status);
  });

  it("redirects 302 for allowlisted destinations", async () => {
    const response = await request(makeApp()).get(
      "/api/actions/outbound?targetType=link&url=https%3A%2F%2Fwww.sba.gov%2F",
    );
    expect(response.status).toBe(302);
    expect(response.headers.location).toMatch(/sba\.gov/);
    expect(recordActionEventMock).toHaveBeenCalled();
    expect(recordOutboundLinkEventMock).toHaveBeenCalled();
    const outboundCall = recordOutboundLinkEventMock.mock.calls[0][0];
    expect(outboundCall.blocked).toBe(false);
  });
});
