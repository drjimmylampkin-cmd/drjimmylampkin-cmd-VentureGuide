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

vi.mock("../server/fundingAgent", () => ({
  seedFundingOptions: vi.fn().mockResolvedValue(undefined),
  runFundingAgent: vi.fn().mockResolvedValue({ added: 5, errors: [] }),
}));

vi.mock("../server/startupTasks", () => ({
  runStartupTask: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("../server/jobQueue", () => ({
  enqueueJob: vi.fn().mockReturnValue({ id: "job_123" }),
}));

import { db } from "../server/db";
import { getUserById } from "../server/auth";
import { registerFundingRoutes } from "../server/routes/funding";

const mockFundingOptions = [
  {
    id: 1,
    name: "SBA Microloan",
    category: "loan",
    iconType: "dollar",
    description: "Small loans for small businesses",
    features: ["Low interest", "Flexible terms"],
    ctaText: "Apply Now",
    url: "https://sba.gov/microloans",
    sourceAuthority: "SBA",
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
  registerFundingRoutes(app);
  return app;
}

describe("funding routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("GET /api/funding", () => {
    it("requires authentication", async () => {
      const response = await request(createApp()).get("/api/funding");

      expect(response.status).toBe(401);
      expect(response.body.error).toMatch(/authentication required/i);
    });

    it("rejects non-pro users", async () => {
      vi.mocked(getUserById).mockResolvedValue({ id: "user_123", role: "user" } as any);

      const response = await request(createApp("user_123")).get("/api/funding");

      expect(response.status).toBe(403);
      expect(response.body.error).toMatch(/pro subscription required/i);
    });

    it("returns funding options for pro users", async () => {
      vi.mocked(getUserById).mockResolvedValue({ id: "user_123", role: "pro" } as any);
      vi.mocked(db.select)
        .mockReturnValueOnce({
          from: vi.fn().mockReturnValue({
            where: vi.fn().mockReturnValue({
              orderBy: vi.fn().mockReturnValue({
                limit: vi.fn().mockReturnValue({
                  offset: vi.fn().mockResolvedValue(mockFundingOptions),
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

      const response = await request(createApp("user_123")).get("/api/funding");

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].name).toBe("SBA Microloan");
    });

    it("allows admin users to access funding options", async () => {
      vi.mocked(getUserById).mockResolvedValue({ id: "admin_1", role: "admin" } as any);
      vi.mocked(db.select)
        .mockReturnValueOnce({
          from: vi.fn().mockReturnValue({
            where: vi.fn().mockReturnValue({
              orderBy: vi.fn().mockReturnValue({
                limit: vi.fn().mockReturnValue({
                  offset: vi.fn().mockResolvedValue(mockFundingOptions),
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

      const response = await request(createApp("admin_1")).get("/api/funding");

      expect(response.status).toBe(200);
    });
  });

  describe("POST /api/agents/funding/refresh", () => {
    it("requires authentication", async () => {
      const response = await request(createApp())
        .post("/api/agents/funding/refresh");

      expect(response.status).toBe(401);
    });

    it("rejects users without canManageContent permission", async () => {
      vi.mocked(getUserById).mockResolvedValue({ id: "user_123", role: "user" } as any);

      const response = await request(createApp("user_123"))
        .post("/api/agents/funding/refresh");

      expect(response.status).toBe(403);
    });

    it("allows admin to trigger funding refresh", async () => {
      vi.mocked(getUserById).mockResolvedValue({ id: "admin_1", role: "admin" } as any);

      const response = await request(createApp("admin_1"))
        .post("/api/agents/funding/refresh");

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.added).toBe(5);
    });
  });
});
