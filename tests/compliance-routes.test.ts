import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

process.env.DATABASE_URL ??=
  "postgresql://postgres:postgres@localhost:5432/ventureguide_test";

vi.mock("../server/db", () => ({
  db: {
    select: vi.fn(),
  },
}));

vi.mock("../server/auth", () => ({
  getUserById: vi.fn(),
}));

vi.mock("../server/complianceAgent", () => ({
  seedStateCompliance: vi.fn().mockResolvedValue(undefined),
  runComplianceAgent: vi.fn().mockResolvedValue({ added: 3, errors: [] }),
}));

vi.mock("../server/startupTasks", () => ({
  runStartupTask: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("../server/jobQueue", () => ({
  enqueueJob: vi.fn().mockReturnValue({ id: "job_456" }),
}));

import { db } from "../server/db";
import { getUserById } from "../server/auth";
import { registerComplianceRoutes } from "../server/routes/compliance";

const mockStates = [
  {
    id: 1,
    stateAbbr: "CA",
    stateName: "California",
    entityTypes: ["LLC", "Corporation", "Sole Proprietorship"],
    formationFeeLlc: 70,
    formationFeeCorp: 100,
    annualReportFee: 800,
    annualReportDueDate: "April 15",
    sosUrl: "https://sos.ca.gov",
    active: "true",
  },
];

function createApp(userId?: string) {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    (req as express.Request & { session: any }).session = {
      userId: userId ?? null,
      userRole: userId ? "user" : null,
    };
    next();
  });
  registerComplianceRoutes(app);
  return app;
}

describe("compliance routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("GET /api/compliance/states", () => {
    it("returns state compliance data without authentication", async () => {
      vi.mocked(db.select)
        .mockReturnValueOnce({
          from: vi.fn().mockReturnValue({
            where: vi.fn().mockReturnValue({
              orderBy: vi.fn().mockReturnValue({
                limit: vi.fn().mockReturnValue({
                  offset: vi.fn().mockResolvedValue(mockStates),
                }),
              }),
            }),
          }),
        } as any)
        .mockReturnValueOnce({
          from: vi.fn().mockReturnValue({
            where: vi.fn().mockResolvedValue([{ count: 1 }]),
          }),
        } as any);

      const response = await request(createApp()).get("/api/compliance/states");

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].stateAbbr).toBe("CA");
    });
  });

  describe("GET /api/compliance/states/:abbr", () => {
    it("returns data for a known state", async () => {
      vi.mocked(db.select).mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([mockStates[0]]),
          }),
        }),
      } as any);

      const response = await request(createApp()).get("/api/compliance/states/CA");

      expect(response.status).toBe(200);
      expect(response.body.data.stateName).toBe("California");
    });

    it("normalises the state abbreviation to uppercase", async () => {
      vi.mocked(db.select).mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([mockStates[0]]),
          }),
        }),
      } as any);

      const response = await request(createApp()).get("/api/compliance/states/ca");

      expect(response.status).toBe(200);
    });

    it("returns 404 for an unknown state", async () => {
      vi.mocked(db.select).mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([]),
          }),
        }),
      } as any);

      const response = await request(createApp()).get("/api/compliance/states/ZZ");

      expect(response.status).toBe(404);
      expect(response.body.error).toMatch(/not found/i);
    });
  });

  describe("POST /api/agents/compliance/refresh", () => {
    it("requires authentication", async () => {
      const response = await request(createApp())
        .post("/api/agents/compliance/refresh");

      expect(response.status).toBe(401);
    });

    it("rejects users without canManageContent permission", async () => {
      vi.mocked(getUserById).mockResolvedValue({ id: "user_123", role: "user" } as any);

      const response = await request(createApp("user_123"))
        .post("/api/agents/compliance/refresh");

      expect(response.status).toBe(403);
    });

    it("allows developer to trigger compliance refresh", async () => {
      vi.mocked(getUserById).mockResolvedValue({ id: "dev_1", role: "developer" } as any);

      const response = await request(createApp("dev_1"))
        .post("/api/agents/compliance/refresh");

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.added).toBe(3);
    });

    it("queues async compliance refresh when async=true", async () => {
      vi.mocked(getUserById).mockResolvedValue({ id: "admin_1", role: "admin" } as any);

      const response = await request(createApp("admin_1"))
        .post("/api/agents/compliance/refresh?async=true");

      expect(response.status).toBe(202);
      expect(response.body.queued).toBe(true);
      expect(response.body.jobId).toBe("job_456");
    });
  });
});
