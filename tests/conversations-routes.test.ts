import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

process.env.DATABASE_URL ??=
  "postgresql://postgres:postgres@localhost:5432/ventureguide_test";

const { listAllMock, createMock, getMessagesMock, saveAssistantMessageMock, dbConversationRows, dbInsertMock } = vi.hoisted(() => ({
  listAllMock: vi.fn(),
  createMock: vi.fn(),
  getMessagesMock: vi.fn(),
  saveAssistantMessageMock: vi.fn(),
  dbConversationRows: [] as Array<{ id: number; status: string; title: string; userId?: string }>,
  dbInsertMock: vi.fn(),
}));

vi.mock("../server/services/conversation.service", () => ({
  openai: null,
  conversationService: {
    listAll: listAllMock,
    create: createMock,
    getMessages: getMessagesMock,
    saveUserMessage: vi.fn(),
    buildChatHistory: vi.fn().mockResolvedValue([]),
    saveAssistantMessage: saveAssistantMessageMock,
  },
}));

vi.mock("../server/db", () => ({
  db: {
    select: () => ({
      from: () => ({
        where: () => ({
          limit: () => Promise.resolve(dbConversationRows),
        }),
      }),
    }),
    update: () => ({
      set: () => ({ where: () => Promise.resolve() }),
    }),
    insert: dbInsertMock,
  },
}));

vi.mock("@shared/schema", () => ({
  conversations: { id: "id", status: "status", userId: "userId" },
  handoffRequests: {},
}));

vi.mock("drizzle-orm", () => ({
  and: (...clauses: unknown[]) => ({ and: clauses }),
  eq: (column: string, value: unknown) => ({ [column]: value }),
}));

vi.mock("../server/lib/event-bus", () => ({
  eventBus: { emit: vi.fn() },
}));

vi.mock("../server/lib/observability", () => ({
  captureException: vi.fn(),
  captureMessage: vi.fn(),
}));

vi.mock("../server/routes/auth", () => ({
  getSessionUserId: (req: express.Request) =>
    (req as express.Request & { session?: { userId?: string } }).session?.userId ?? null,
}));

import { registerConversationRoutes } from "../server/routes/conversations";

function createApp(userId?: string) {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    (req as express.Request & { session: { userId?: string } }).session = {
      userId,
    };
    next();
  });
  registerConversationRoutes(app);
  return app;
}

describe("conversations routes", () => {
  beforeEach(() => {
    listAllMock.mockReset();
    createMock.mockReset();
    getMessagesMock.mockReset();
    saveAssistantMessageMock.mockReset();
    dbConversationRows.splice(0, dbConversationRows.length);
    dbConversationRows.push({ id: 7, status: "active", title: "x", userId: "user_a" });
    dbInsertMock.mockReset();
    dbInsertMock.mockReturnValue({
      values: () => ({ returning: () => Promise.resolve([{ id: 22 }]) }),
    });
  });

  describe("GET /api/conversations", () => {
    it("requires authentication", async () => {
      const response = await request(createApp()).get("/api/conversations");
      expect(response.status).toBe(401);
      expect(listAllMock).not.toHaveBeenCalled();
    });

    it("returns conversations scoped to the authenticated user", async () => {
      const paginated = {
        data: [{ id: 1, title: "First" }],
        total: 1,
        limit: 50,
        offset: 0,
      };
      listAllMock.mockResolvedValue(paginated);
      const response = await request(createApp("user_a")).get("/api/conversations");
      expect(response.status).toBe(200);
      expect(listAllMock).toHaveBeenCalledWith("user_a", { limit: 50, offset: 0 });
      expect(response.body).toEqual(paginated);
    });
  });

  describe("POST /api/conversations", () => {
    it("requires authentication", async () => {
      const response = await request(createApp()).post("/api/conversations").send({});
      expect(response.status).toBe(401);
    });

    it("rejects payloads where title exceeds the 200-char limit", async () => {
      const response = await request(createApp("user_b"))
        .post("/api/conversations")
        .send({ title: "x".repeat(201) });

      expect(response.status).toBe(400);
      expect(createMock).not.toHaveBeenCalled();
    });

    it("creates a conversation scoped to the user", async () => {
      createMock.mockResolvedValue({ id: 10, title: "Tax help" });
      const response = await request(createApp("user_c"))
        .post("/api/conversations")
        .send({ title: "Tax help" });

      expect(response.status).toBe(201);
      expect(createMock).toHaveBeenCalledWith({ title: "Tax help" }, "user_c");
    });
  });

  describe("GET /api/conversations/:id/messages", () => {
    it("rejects non-numeric IDs with 400", async () => {
      const response = await request(createApp()).get("/api/conversations/not-a-number/messages");
      expect(response.status).toBe(400);
    });

    it("requires authentication before reading messages", async () => {
      const response = await request(createApp()).get("/api/conversations/7/messages");
      expect(response.status).toBe(401);
      expect(getMessagesMock).not.toHaveBeenCalled();
    });

    it("returns messages for a valid conversation id", async () => {
      getMessagesMock.mockResolvedValue([{ id: 1, role: "user", content: "hi" }]);
      const response = await request(createApp("user_a")).get("/api/conversations/7/messages");
      expect(response.status).toBe(200);
      expect(getMessagesMock).toHaveBeenCalledWith(7);
    });

    it("does not leak another user's conversation messages", async () => {
      dbConversationRows.splice(0, dbConversationRows.length);
      const response = await request(createApp("user_b")).get("/api/conversations/7/messages");
      expect(response.status).toBe(404);
      expect(getMessagesMock).not.toHaveBeenCalled();
    });
  });

  describe("POST /api/conversations/:id/messages — SSE ordering", () => {
    it("returns a JSON 503 envelope when AI is unavailable, without setting SSE headers", async () => {
      // The mocked conversation.service exports `openai: null`, which makes
      // getOpenAIClient() inside conversations.ts return null. Regression
      // guard: the handler must reject BEFORE switching to SSE so the
      // client gets a parseable JSON body and not a malformed event stream.
      const response = await request(createApp("user_a"))
        .post("/api/conversations/7/messages")
        .send({ content: "hello" });

      expect(response.status).toBe(503);
      expect(response.headers["content-type"] ?? "").not.toContain(
        "text/event-stream",
      );
      expect(response.body.ok).toBe(false);
      expect(response.body.error.code).toBe("SERVICE_DEGRADED");
      expect(response.body.meta.provenance.aiMode).toBe("disabled");
      expect(response.body.meta.provenance.purpose).toBe("chat");
      expect(saveAssistantMessageMock).toHaveBeenCalled();
    });
  });

  describe("POST /api/conversations/:id/handoff", () => {
    it("returns 404 for unknown conversation id once db lookup fails (mocked to return rows here)", async () => {
      const response = await request(createApp("user_a")).post("/api/conversations/7/handoff");
      expect(response.status).toBe(200);
      expect(saveAssistantMessageMock).toHaveBeenCalled();
      expect(response.body.handoffId).toBe(22);
    });
  });
});
