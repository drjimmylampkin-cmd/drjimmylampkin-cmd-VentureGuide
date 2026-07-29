import express from "express";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";

vi.mock("../server/lib/observability", () => ({
  captureException: vi.fn(),
  captureMessage: vi.fn(),
}));

import { createCsrfOriginGuard } from "../server/middleware/csrf";

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use(createCsrfOriginGuard(["http://localhost:5000", "https://ventureguide.com"]));
  app.get("/api/safe", (_req, res) => res.json({ ok: true }));
  app.post("/api/wizard/progress", (_req, res) => res.status(204).end());
  app.post("/api/stripe/webhook", (_req, res) => res.json({ ok: true }));
  app.post("/api/observability/client-error", (_req, res) => res.status(202).end());
  app.post("/auth/login", (_req, res) => res.json({ ok: true }));
  return app;
}

describe("csrfOriginGuard", () => {
  it("allows GET requests with no origin header", async () => {
    const res = await request(buildApp()).get("/api/safe");
    expect(res.status).toBe(200);
  });

  it("rejects POST to /api/* with no Origin or Referer header", async () => {
    const res = await request(buildApp()).post("/api/wizard/progress").send({});
    expect(res.status).toBe(403);
    expect(res.body.error).toMatch(/origin/i);
  });

  it("allows a native app request carrying the non-simple client header", async () => {
    const res = await request(buildApp())
      .post("/api/wizard/progress")
      .set("X-VentureGuide-Client", "mobile")
      .send({});
    expect(res.status).toBe(204);
  });

  it("does not trust an arbitrary native client header value", async () => {
    const res = await request(buildApp())
      .post("/api/wizard/progress")
      .set("X-VentureGuide-Client", "browser")
      .send({});
    expect(res.status).toBe(403);
  });

  it("rejects POST to /api/* with a foreign Origin header", async () => {
    const res = await request(buildApp())
      .post("/api/wizard/progress")
      .set("Origin", "https://attacker.example")
      .send({});
    expect(res.status).toBe(403);
    expect(res.body.error).toMatch(/cross-site/i);
  });

  it("rejects POST when Referer points to a foreign origin", async () => {
    const res = await request(buildApp())
      .post("/api/wizard/progress")
      .set("Referer", "https://attacker.example/some/page")
      .send({});
    expect(res.status).toBe(403);
  });

  it("allows POST when Origin matches an allowed origin exactly", async () => {
    const res = await request(buildApp())
      .post("/api/wizard/progress")
      .set("Origin", "http://localhost:5000")
      .send({});
    expect(res.status).toBe(204);
  });

  it("allows POST when Referer matches an allowed origin", async () => {
    const res = await request(buildApp())
      .post("/api/wizard/progress")
      .set("Referer", "https://ventureguide.com/wizard")
      .send({});
    expect(res.status).toBe(204);
  });

  it("exempts /api/stripe/webhook (cross-origin by design)", async () => {
    const res = await request(buildApp())
      .post("/api/stripe/webhook")
      .set("Origin", "https://api.stripe.com")
      .send({});
    expect(res.status).toBe(200);
  });

  it("exempts /api/observability/client-error", async () => {
    const res = await request(buildApp())
      .post("/api/observability/client-error")
      .send({});
    expect(res.status).toBe(202);
  });

  it("does not apply to non-/api paths", async () => {
    const res = await request(buildApp()).post("/auth/login").send({});
    expect(res.status).toBe(200);
  });
});
