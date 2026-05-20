import { describe, it, expect, beforeAll } from "vitest";

/**
 * Integration tests for the storage layer.
 *
 * These tests require a running PostgreSQL instance with DATABASE_URL set.
 * They exercise the IStorage interface against the real database to verify
 * that Drizzle queries, pagination, and entity CRUD work end-to-end.
 *
 * Run with: DATABASE_URL=postgresql://... npm test -- tests/integration/storage.test.ts
 */

const DB_AVAILABLE = !!process.env.DATABASE_URL && process.env.RUN_INTEGRATION === "true";

describe.skipIf(!DB_AVAILABLE)("Storage integration tests", () => {
  let storage: typeof import("../../server/storage").storage;

  beforeAll(async () => {
    const mod = await import("../../server/storage");
    storage = mod.storage;
  });

  describe("User CRUD", () => {
    it("should create and retrieve a user", async () => {
      const username = `integration_${Date.now()}`;
      const user = await storage.createUser({
        username,
        email: `${username}@test.com`,
        password: "hashed_password",
      });

      expect(user).toBeDefined();
      expect(user.username).toBe(username);

      const fetched = await storage.getUser(user.id);
      expect(fetched).toBeDefined();
      expect(fetched!.username).toBe(username);
    });

    it("should find user by username", async () => {
      const username = `integration_find_${Date.now()}`;
      await storage.createUser({
        username,
        email: `${username}@test.com`,
        password: "hashed_password",
      });

      const found = await storage.getUserByUsername(username);
      expect(found).toBeDefined();
      expect(found!.username).toBe(username);
    });
  });

  describe("Conversations", () => {
    it("should create conversation and retrieve by user", async () => {
      const username = `conv_user_${Date.now()}`;
      const user = await storage.createUser({
        username,
        email: `${username}@test.com`,
        password: "hashed_password",
      });

      const conversation = await storage.createConversation({
        userId: user.id,
        title: "Test conversation",
      });

      expect(conversation).toBeDefined();
      expect(conversation.title).toBe("Test conversation");

      const conversations = await storage.getConversationsByUserId(user.id);
      expect(conversations.length).toBeGreaterThanOrEqual(1);
      expect(conversations.some((c) => c.id === conversation.id)).toBe(true);
    });
  });

  describe("Pagination", () => {
    it("should respect limit and offset parameters", async () => {
      const allFunding = await storage.getFundingOptions();
      if (allFunding.length >= 2) {
        const page1 = await storage.getFundingOptions({ limit: 1, offset: 0 });
        const page2 = await storage.getFundingOptions({ limit: 1, offset: 1 });

        expect(page1.length).toBeLessThanOrEqual(1);
        expect(page2.length).toBeLessThanOrEqual(1);
        if (page1.length > 0 && page2.length > 0) {
          expect(page1[0].id).not.toBe(page2[0].id);
        }
      }
    });
  });
});
