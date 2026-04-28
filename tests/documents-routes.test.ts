import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

process.env.DATABASE_URL ??=
  "postgresql://postgres:postgres@localhost:5432/ventureguide_test";

vi.mock("../server/db", () => ({
  db: {
    select: vi.fn(),
    insert: vi.fn(),
  },
}));

vi.mock("../server/auth", () => ({
  getUserById: vi.fn(),
}));

vi.mock("../server/documentGenerator", () => ({
  generateDocument: vi.fn(),
  seedDocumentTemplates: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("../server/startupTasks", () => ({
  runStartupTask: vi.fn().mockResolvedValue(undefined),
}));

import { db } from "../server/db";
import { getUserById } from "../server/auth";
import { generateDocument } from "../server/documentGenerator";
import { registerDocumentRoutes } from "../server/routes/documents";

const freeTemplate = {
  id: 1,
  slug: "nda",
  name: "Non-Disclosure Agreement",
  description: "Standard NDA",
  category: "legal",
  proOnly: "false",
  inputFields: [],
  promptTemplate: "Generate NDA for {{partyA}}",
  active: "true",
};

const proTemplate = {
  ...freeTemplate,
  id: 2,
  slug: "operating-agreement",
  name: "LLC Operating Agreement",
  proOnly: "true",
};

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
  registerDocumentRoutes(app);
  return app;
}

function mockSelectChain(rows: any[]) {
  vi.mocked(db.select).mockReturnValue({
    from: vi.fn().mockReturnValue({
      where: vi.fn().mockReturnValue({
        limit: vi.fn().mockResolvedValue(rows),
      }),
    }),
  } as any);
}

function mockSelectChainNoLimit(rows: any[]) {
  vi.mocked(db.select).mockReturnValue({
    from: vi.fn().mockReturnValue({
      where: vi.fn().mockResolvedValue(rows),
    }),
  } as any);
}

describe("document routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("GET /api/documents/types", () => {
    it("returns available document templates", async () => {
      mockSelectChainNoLimit([freeTemplate]);

      const response = await request(createApp()).get("/api/documents/types");

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].slug).toBe("nda");
    });
  });

  describe("POST /api/documents/generate", () => {
    it("returns 400 for missing template slug", async () => {
      const response = await request(createApp())
        .post("/api/documents/generate")
        .send({ inputs: {} });

      expect(response.status).toBe(400);
    });

    it("returns 404 when template does not exist", async () => {
      mockSelectChain([]);

      const response = await request(createApp())
        .post("/api/documents/generate")
        .send({ templateSlug: "nonexistent", inputs: {} });

      expect(response.status).toBe(404);
      expect(response.body.error).toMatch(/not found/i);
    });

    it("generates a free template without authentication", async () => {
      mockSelectChain([freeTemplate]);
      vi.mocked(generateDocument).mockResolvedValue({
        title: "NDA Document",
        content: "This is an NDA...",
      } as any);

      const response = await request(createApp())
        .post("/api/documents/generate")
        .send({ templateSlug: "nda", inputs: { partyA: "Acme Corp" } });

      expect(response.status).toBe(200);
      expect(response.body.data.title).toBe("NDA Document");
      expect(response.body.data.content).toContain("DISCLAIMER");
    });

    it("requires authentication for pro-only templates", async () => {
      mockSelectChain([proTemplate]);

      const response = await request(createApp())
        .post("/api/documents/generate")
        .send({ templateSlug: "operating-agreement", inputs: {} });

      expect(response.status).toBe(403);
      expect(response.body.upgradeRequired).toBe(true);
    });

    it("blocks non-pro users from pro-only templates", async () => {
      mockSelectChain([proTemplate]);
      vi.mocked(getUserById).mockResolvedValue({ id: "user_123", role: "user" } as any);

      const response = await request(createApp("user_123"))
        .post("/api/documents/generate")
        .send({ templateSlug: "operating-agreement", inputs: {} });

      expect(response.status).toBe(403);
      expect(response.body.upgradeRequired).toBe(true);
    });

    it("allows pro users to generate pro-only templates", async () => {
      mockSelectChain([proTemplate]);
      vi.mocked(getUserById).mockResolvedValue({ id: "user_123", role: "pro" } as any);
      vi.mocked(generateDocument).mockResolvedValue({
        title: "Operating Agreement",
        content: "This is an operating agreement...",
      } as any);
      vi.mocked(db.insert).mockReturnValue({
        values: vi.fn().mockResolvedValue(undefined),
      } as any);

      const response = await request(createApp("user_123"))
        .post("/api/documents/generate")
        .send({ templateSlug: "operating-agreement", inputs: { companyName: "Acme LLC" } });

      expect(response.status).toBe(200);
      expect(response.body.data.title).toBe("Operating Agreement");
    });
  });
});
