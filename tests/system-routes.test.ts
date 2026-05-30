import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

process.env.DATABASE_URL ??=
  "postgresql://postgres:postgres@localhost:5432/ventureguide_test";

vi.mock("../server/observability", () => ({
  getMetricsSnapshot: vi.fn(() => ({
    startedAt: "2026-05-29T00:00:00Z",
    totalRequests: 42,
    byStatusBucket: { "2xx": 38, "3xx": 1, "4xx": 2, "5xx": 1 },
    avgLatencyMs: 12.5,
    uptimeSeconds: 100,
  })),
  observabilityMiddleware: (_req: any, _res: any, next: any) => next(),
}));

const requireAdminMock = vi.fn();
vi.mock("../server/middleware/auth", () => ({
  requireAdminOrDeveloper: (req: any, res: any, next: any) =>
    requireAdminMock(req, res, next),
}));

vi.mock("../server/jobQueue", () => ({
  listJobs: vi.fn(),
  getJob: vi.fn(),
}));

import { getMetricsSnapshot } from "../server/observability";
import { listJobs, getJob } from "../server/jobQueue";

beforeEach(() => {
  vi.clearAllMocks();
  requireAdminMock.mockImplementation((_req, _res, next) => next());
});

/**
 * /api/metrics, /api/jobs, and /api/jobs/:jobId are mounted directly in
 * server/routes.ts (not in a feature module). To test them without
 * spinning up the full bootstrap we build a slim Express app and mount
 * the same handlers shape.
 */
function buildApp() {
  const app = express();
  app.use(express.json());

  app.get("/api/metrics", requireAdminMock as any, (_req, res) => {
    res.json(getMetricsSnapshot());
  });
  app.get("/api/jobs", requireAdminMock as any, async (_req, res) => {
    res.json({ data: await listJobs(100) });
  });
  app.get("/api/jobs/:jobId", requireAdminMock as any, async (req, res) => {
    const job = await getJob(req.params.jobId);
    if (!job) {
      return res.status(404).json({ error: "Job not found" });
    }
    return res.json({ data: job });
  });

  return app;
}

describe("GET /api/metrics (JSON snapshot)", () => {
  it("returns the in-memory snapshot for admins", async () => {
    const response = await request(buildApp()).get("/api/metrics");
    expect(response.status).toBe(200);
    expect(response.body.totalRequests).toBe(42);
    expect(response.body.byStatusBucket["5xx"]).toBe(1);
    expect(response.body.uptimeSeconds).toBe(100);
  });

  it("is admin-gated", async () => {
    requireAdminMock.mockImplementationOnce((_req, res) =>
      res.status(403).json({ error: "Insufficient permissions" }),
    );
    const response = await request(buildApp()).get("/api/metrics");
    expect(response.status).toBe(403);
    expect(getMetricsSnapshot).not.toHaveBeenCalled();
  });
});

describe("GET /api/jobs", () => {
  it("returns the recent job list", async () => {
    vi.mocked(listJobs).mockResolvedValueOnce([
      { id: "job-1", type: "content_generation" } as any,
      { id: "job-2", type: "video_processing" } as any,
    ]);
    const response = await request(buildApp()).get("/api/jobs");
    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(2);
    expect(vi.mocked(listJobs)).toHaveBeenCalledWith(100);
  });

  it("is admin-gated", async () => {
    requireAdminMock.mockImplementationOnce((_req, res) =>
      res.status(401).json({ error: "Authentication required" }),
    );
    const response = await request(buildApp()).get("/api/jobs");
    expect(response.status).toBe(401);
    expect(listJobs).not.toHaveBeenCalled();
  });
});

describe("GET /api/jobs/:jobId", () => {
  it("returns 404 for an unknown job id", async () => {
    vi.mocked(getJob).mockResolvedValueOnce(undefined);
    const response = await request(buildApp()).get("/api/jobs/missing");
    expect(response.status).toBe(404);
  });

  it("returns the job when found", async () => {
    vi.mocked(getJob).mockResolvedValueOnce({
      id: "job-7",
      type: "content_generation",
    } as any);
    const response = await request(buildApp()).get("/api/jobs/job-7");
    expect(response.status).toBe(200);
    expect(response.body.data.id).toBe("job-7");
  });
});
