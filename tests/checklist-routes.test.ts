import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

process.env.DATABASE_URL ??=
  "postgresql://postgres:postgres@localhost:5432/ventureguide_test";

const store = new Map<string, { userId: string; completedItems: string[] }>();

vi.mock("../server/db", () => {
  function selectChecklist() {
    let userIdFilter: string | undefined;
    const builder = {
      where(predicate: { userId?: string }) {
        if (predicate?.userId) userIdFilter = predicate.userId;
        return builder;
      },
      async limit() {
        if (!userIdFilter) return [];
        const row = store.get(userIdFilter);
        return row ? [row] : [];
      },
    };
    return builder;
  }

  return {
    db: {
      select: () => ({ from: () => selectChecklist() }),
      insert: () => ({
        values(row: { userId: string; completedItems: string[] }) {
          return {
            async returning() {
              store.set(row.userId, row);
              return [row];
            },
          };
        },
      }),
      update: () => ({
        set(patch: { completedItems: string[] }) {
          return {
            where(predicate: { userId?: string }) {
              return {
                async returning() {
                  if (predicate.userId && store.has(predicate.userId)) {
                    const merged = { ...store.get(predicate.userId)!, ...patch };
                    store.set(predicate.userId, merged);
                    return [merged];
                  }
                  return [];
                },
              };
            },
          };
        },
      }),
    },
  };
});

vi.mock("@shared/schema", () => ({
  checklistProgress: { userId: "userId" },
}));

vi.mock("drizzle-orm", () => ({
  eq: (column: string, value: unknown) => ({ [column]: value }),
}));

vi.mock("../server/lib/observability", () => ({
  captureException: vi.fn(),
  captureMessage: vi.fn(),
}));

vi.mock("../server/routes/auth", () => ({
  getSessionUserId: (req: express.Request) =>
    (req as express.Request & { session?: { userId?: string } }).session?.userId ?? null,
}));

import { registerChecklistRoutes } from "../server/routes/checklist";

function createApp(userId?: string) {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    (req as express.Request & { session: { userId?: string } }).session = {
      userId,
    };
    next();
  });
  registerChecklistRoutes(app);
  return app;
}

describe("checklist routes", () => {
  beforeEach(() => {
    store.clear();
  });

  it("GET /api/user/checklist requires authentication", async () => {
    const response = await request(createApp()).get("/api/user/checklist");
    expect(response.status).toBe(401);
  });

  it("GET /api/user/checklist returns an empty list for new users", async () => {
    const response = await request(createApp("user_a")).get("/api/user/checklist");
    expect(response.status).toBe(200);
    expect(response.body.completedItems).toEqual([]);
  });

  it("PUT /api/user/checklist creates progress on first call (201)", async () => {
    const response = await request(createApp("user_b"))
      .put("/api/user/checklist")
      .send({ completedItems: ["item-1", "item-2"] });

    expect(response.status).toBe(201);
    expect(response.body.completedItems).toEqual(["item-1", "item-2"]);
    expect(store.get("user_b")?.completedItems).toEqual(["item-1", "item-2"]);
  });

  it("PUT /api/user/checklist updates progress on subsequent calls (200)", async () => {
    store.set("user_c", { userId: "user_c", completedItems: ["item-1"] });
    const response = await request(createApp("user_c"))
      .put("/api/user/checklist")
      .send({ completedItems: ["item-1", "item-2", "item-3"] });

    expect(response.status).toBe(200);
    expect(response.body.completedItems).toEqual(["item-1", "item-2", "item-3"]);
  });

  it("PUT /api/user/checklist rejects non-array bodies with 400", async () => {
    const response = await request(createApp("user_d"))
      .put("/api/user/checklist")
      .send({ completedItems: "nope" });

    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(/array/i);
  });

  it("PUT /api/user/checklist requires authentication", async () => {
    const response = await request(createApp())
      .put("/api/user/checklist")
      .send({ completedItems: [] });

    expect(response.status).toBe(401);
  });
});
