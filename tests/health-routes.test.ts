import express from "express";
import { createServer } from "http";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

process.env.DATABASE_URL ??=
  "postgresql://postgres:postgres@localhost:5432/ventureguide_test";

vi.mock("../server/db", () => ({
  db: {
    execute: vi.fn().mockResolvedValue([{ ok: 1 }]),
  },
}));

vi.mock("../server/openapi", () => ({ openApiSpec: {} }));
vi.mock("../server/routes/auth", () => ({ registerAuthRoutes: vi.fn() }));
vi.mock("../server/routes/conversations", () => ({
  registerConversationRoutes: vi.fn(),
}));
vi.mock("../server/routes/funding", () => ({ registerFundingRoutes: vi.fn() }));
vi.mock("../server/routes/resources", () => ({
  registerResourceRoutes: vi.fn(),
}));
vi.mock("../server/routes/compliance", () => ({
  registerComplianceRoutes: vi.fn(),
}));
vi.mock("../server/routes/documents", () => ({
  registerDocumentRoutes: vi.fn(),
}));
vi.mock("../server/routes/tools", () => ({ registerToolRoutes: vi.fn() }));
vi.mock("../server/routes/partners", () => ({
  registerPartnerRoutes: vi.fn(),
}));
vi.mock("../server/routes/email-leads", () => ({
  registerEmailLeadRoutes: vi.fn(),
}));
vi.mock("../server/routes/wizard", () => ({ registerWizardRoutes: vi.fn() }));
vi.mock("../server/routes/stripe", () => ({ registerStripeRoutes: vi.fn() }));
vi.mock("../server/routes/checklist", () => ({
  registerChecklistRoutes: vi.fn(),
}));

vi.mock("../server/jobQueue", () => ({
  resumePendingJobs: vi.fn().mockResolvedValue(undefined),
  getJob: vi.fn(),
  listJobs: vi.fn().mockResolvedValue([]),
}));

import { db } from "../server/db";
import { registerRoutes } from "../server/routes";

describe("health and readiness routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(db.execute).mockResolvedValue([{ ok: 1 }] as never);
  });

  it("reports a healthy API status", async () => {
    const app = express();
    const server = createServer(app);
    await registerRoutes(server, app);

    const response = await request(app).get("/api/health");

    expect(response.status).toBe(200);
    expect(response.body.status).toBe("ok");
    expect(response.body).toHaveProperty("timestamp");
  });

  it("reports readiness degradation when the database check fails", async () => {
    vi.mocked(db.execute).mockRejectedValueOnce(new Error("db down"));

    const app = express();
    const server = createServer(app);
    await registerRoutes(server, app);

    const response = await request(app).get("/api/ready");

    expect(response.status).toBe(503);
    expect(response.body).toEqual(
      expect.objectContaining({ status: "degraded", db: "error" }),
    );
  });
});
