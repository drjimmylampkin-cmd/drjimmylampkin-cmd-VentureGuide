import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

process.env.DATABASE_URL ??=
  "postgresql://postgres:postgres@localhost:5432/ventureguide_test";

const dbStore = {
  sessions: [] as any[],
  messages: [] as any[],
  insertedSessionReturn: [] as any[],
  insertedMessageReturn: [] as any[],
};

vi.mock("../server/db", () => ({
  db: {
    insert: vi.fn(),
    select: vi.fn(),
  },
}));

vi.mock("../server/engines/tutor/tutor-engine", () => ({
  buildTutorOpening: vi.fn(),
  generateTutorReply: vi.fn(),
}));

vi.mock("../server/services/ai-run.service", () => ({
  recordAiRun: vi.fn(),
}));

vi.mock("../server/middleware/auth", () => ({
  requireAuth: (_req: any, _res: any, next: any) => next(),
  requireAdminOrDeveloper: (_req: any, _res: any, next: any) => next(),
}));

vi.mock("@shared/schema", () => ({
  aiTutorMessages: {
    sessionId: "sessionId",
    createdAt: "createdAt",
  },
  aiTutorSessions: {
    id: "id",
    userId: "userId",
  },
}));

vi.mock("drizzle-orm", () => ({
  and: (...args: unknown[]) => ({ and: args }),
  eq: (col: string, val: unknown) => ({ eq: [col, val] }),
}));

import { db } from "../server/db";
import {
  buildTutorOpening,
  generateTutorReply,
} from "../server/engines/tutor/tutor-engine";
import { registerAiTutorRoutes } from "../server/routes/ai-tutor";

function buildApp(userId?: string) {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    (req as any).session = { userId: userId ?? null };
    next();
  });
  registerAiTutorRoutes(app);
  return app;
}

beforeEach(() => {
  vi.clearAllMocks();
  dbStore.sessions = [];
  dbStore.messages = [];

  // Default db.insert mock: chainable .values().returning() that
  // resolves to the queued rows.
  vi.mocked(db.insert).mockImplementation(((_table: unknown) => ({
    values: (rows: unknown) => ({
      returning: async () => {
        if (
          _table &&
          typeof _table === "object" &&
          "id" in (_table as Record<string, unknown>) &&
          "userId" in (_table as Record<string, unknown>)
        ) {
          const row = Array.isArray(rows) ? rows[0] : rows;
          const stored = { id: "session-1", ...(row as object) };
          dbStore.sessions.push(stored);
          return [stored];
        }
        const row = Array.isArray(rows) ? rows[0] : rows;
        const stored = { id: dbStore.messages.length + 1, ...(row as object) };
        dbStore.messages.push(stored);
        return [stored];
      },
    }),
  })) as any);
});

describe("POST /api/ai/tutor/sessions", () => {
  it("creates a session, persists the opening message, and 201s", async () => {
    vi.mocked(buildTutorOpening).mockReturnValue({
      topic: "business_formation",
      skillLevel: "beginner",
      goal: "Start an LLC",
      lessons: [{ id: "x", title: "x", objective: "x", checkpoints: [] }],
      openingMessage: "Welcome to your business formation tutor session.",
    });

    const response = await request(buildApp("user-1"))
      .post("/api/ai/tutor/sessions")
      .send({
        topic: "business_formation",
        skillLevel: "beginner",
        goal: "Start an LLC",
      });

    expect(response.status).toBe(201);
    expect(response.body.ok).toBe(true);
    expect(response.body.data.session.id).toBe("session-1");
    expect(response.body.data.openingMessage.role).toBe("assistant");
    expect(response.body.data.openingMessage.content).toContain("Welcome");
  });

  it("returns 400 when the body fails validation", async () => {
    const response = await request(buildApp("user-1"))
      .post("/api/ai/tutor/sessions")
      .send({ topic: "not-a-real-topic" });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });
});

describe("GET /api/ai/tutor/sessions/:id", () => {
  it("returns 404 when the session does not belong to the user", async () => {
    vi.mocked(db.select).mockReturnValue({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          limit: vi.fn().mockResolvedValue([]),
        }),
      }),
    } as any);

    const response = await request(buildApp("user-2")).get(
      "/api/ai/tutor/sessions/session-1",
    );
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });

  it("returns the session and its messages when ownership matches", async () => {
    let selectCallIndex = 0;
    vi.mocked(db.select).mockImplementation(() => {
      const index = selectCallIndex++;
      return {
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue(
              index === 0
                ? [
                    {
                      id: "session-1",
                      userId: "user-1",
                      topic: "business_formation",
                      skillLevel: "beginner",
                    },
                  ]
                : [],
            ),
            orderBy: vi.fn().mockResolvedValue([
              { id: 1, sessionId: "session-1", role: "assistant", content: "Welcome" },
              { id: 2, sessionId: "session-1", role: "user", content: "hi" },
            ]),
          }),
        }),
      } as any;
    });

    const response = await request(buildApp("user-1")).get(
      "/api/ai/tutor/sessions/session-1",
    );
    expect(response.status).toBe(200);
    expect(response.body.data.session.id).toBe("session-1");
    expect(response.body.data.messages).toHaveLength(2);
  });
});

describe("POST /api/ai/tutor/sessions/:id/messages", () => {
  it("returns 404 when the session does not belong to the user", async () => {
    vi.mocked(db.select).mockReturnValue({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          limit: vi.fn().mockResolvedValue([]),
        }),
      }),
    } as any);

    const response = await request(buildApp("user-2"))
      .post("/api/ai/tutor/sessions/session-1/messages")
      .send({ message: "hi" });

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });

  it("appends the user message, calls the engine, and returns 503 with degraded provenance", async () => {
    // Two select chains: session lookup → prior messages.
    let selectCallIndex = 0;
    vi.mocked(db.select).mockImplementation(() => {
      const index = selectCallIndex++;
      return {
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue(
              index === 0
                ? [
                    {
                      id: "session-1",
                      userId: "user-1",
                      topic: "business_formation",
                      skillLevel: "beginner",
                      goal: null,
                    },
                  ]
                : [],
            ),
            orderBy: vi.fn().mockResolvedValue([]),
          }),
        }),
      } as any;
    });

    vi.mocked(generateTutorReply).mockResolvedValueOnce({
      text: "",
      provenance: {
        aiMode: "disabled",
        purpose: "tutor",
        generatedAt: new Date().toISOString(),
        confidence: "low",
        warnings: ["OPENAI_API_KEY is not configured."],
        citations: [],
      },
    });

    const response = await request(buildApp("user-1"))
      .post("/api/ai/tutor/sessions/session-1/messages")
      .send({ message: "where do I start?" });

    expect(response.status).toBe(503);
    expect(response.body.meta.provenance.aiMode).toBe("disabled");
    expect(response.body.data.userMessage.content).toBe("where do I start?");
    expect(response.body.data.assistantMessage.content).toMatch(
      /unavailable/i,
    );
  });
});
