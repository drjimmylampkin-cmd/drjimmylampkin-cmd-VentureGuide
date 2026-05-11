import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

process.env.DATABASE_URL ??=
  "postgresql://postgres:postgres@localhost:5432/ventureguide_test";

const ORIGINAL_ENV = { ...process.env };

const { selectMock, insertedRows } = vi.hoisted(() => ({
  selectMock: vi.fn<() => Promise<unknown[]>>(),
  insertedRows: [] as Array<Record<string, unknown>>,
}));

vi.mock("../server/db", () => ({
  db: {
    select() {
      return {
        from: () => ({
          where: () => ({ limit: () => selectMock() }),
          limit: () => selectMock(),
        }),
      };
    },
    update() {
      return {
        set: () => ({ where: () => Promise.resolve() }),
      };
    },
    insert() {
      return {
        values(row: Record<string, unknown>) {
          insertedRows.push(row);
          return Promise.resolve();
        },
      };
    },
  },
}));

vi.mock("@shared/schema", () => ({
  users: { id: "id", username: "username", email: "email" },
}));

vi.mock("drizzle-orm", () => ({
  eq: (column: string, value: unknown) => ({ [column]: value }),
  sql: (strings: TemplateStringsArray, ...values: unknown[]) => ({
    strings,
    values,
  }),
}));

vi.mock("../server/lib/observability", () => ({
  captureException: vi.fn(),
  captureMessage: vi.fn(),
}));

import { ensureDefaultUsers } from "../server/seed-users";

beforeEach(() => {
  process.env = { ...ORIGINAL_ENV };
  process.env.DEFAULT_USERS_PASSWORD = "test-password-1234";
  selectMock.mockReset();
  insertedRows.length = 0;
});

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
});

describe("ensureDefaultUsers", () => {
  it("skips entirely when at least one user already exists", async () => {
    // First select() (the early-out check) returns a row.
    selectMock.mockResolvedValue([{ id: "u_existing" }]);
    await ensureDefaultUsers();
    expect(insertedRows).toHaveLength(0);
  });

  it("inserts default users on a fresh database", async () => {
    // First call: empty (no users yet).
    // Subsequent calls (per-user lookup in the loop) also return empty.
    selectMock.mockResolvedValue([]);
    await ensureDefaultUsers();
    expect(insertedRows.length).toBeGreaterThan(0);
    const usernames = insertedRows.map((r) => r.username);
    expect(usernames).toContain("jmlampkinjr");
  });
});
