import { drizzle } from "drizzle-orm/node-postgres";
import type { PoolClient } from "pg";
import pg from "pg";
import * as schema from "@shared/schema";
import { runtimeEnv } from "./env";

const { Pool } = pg;

const basePoolConfig = {
  connectionString: runtimeEnv.DATABASE_URL,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
};

/**
 * When set, request-serving connections assume a least-privilege role, so the
 * FORCE ROW LEVEL SECURITY policies added in 0013/0018 are actually evaluated —
 * a table owner bypasses them otherwise. The role is applied through the
 * startup packet (`-c role=…`) rather than a `SET ROLE` statement after
 * connecting, so it is in effect before the connection is usable at all: a
 * missing or forbidden role fails the connection instead of silently leaving
 * the owner's privileges in place for whatever query races ahead. The value is
 * validated as a bare identifier by the env schema.
 *
 * Prerequisite before enabling: every request path that touches tenant data
 * must run inside withTenantTransaction, otherwise the policies see no
 * app.current_user_id and correctly return nothing.
 */
const runtimeRole = runtimeEnv.DATABASE_RUNTIME_ROLE;

const pool = new Pool({
  ...basePoolConfig,
  max: 20,
  ...(runtimeRole ? { options: `-c role=${runtimeRole}` } : {}),
});

let privileged: { pool: pg.Pool; db: ReturnType<typeof drizzle> } | null = null;

/**
 * Schema migrations and admin bootstrap need the connection owner's privileges,
 * which the runtime role deliberately does not have. They must not borrow the
 * request pool; this one is created on first use so ordinary replicas never
 * open it.
 */
function privilegedResources(): { pool: pg.Pool; db: ReturnType<typeof drizzle> } {
  if (!privileged) {
    if (!runtimeRole) {
      privileged = { pool, db: drizzle(pool, { schema }) };
    } else {
      const privilegedPool = new Pool({ ...basePoolConfig, max: 4 });
      privileged = {
        pool: privilegedPool,
        db: drizzle(privilegedPool, { schema }),
      };
    }
  }
  return privileged;
}

export function getPrivilegedPool(): pg.Pool {
  return privilegedResources().pool;
}

export function getPrivilegedDb(): ReturnType<typeof drizzle> {
  return privilegedResources().db;
}

/** Closes the privileged pool if it was ever opened. */
export async function endPrivilegedPool(): Promise<void> {
  if (privileged && privileged.pool !== pool) {
    await privileged.pool.end();
  }
  privileged = null;
}

export const db = drizzle(pool, { schema });
export { pool };

export interface TenantTransactionContext {
  userId: string;
  organizationId?: string | null;
}

/**
 * Run a transaction with the row-level security context that migration
 * 0013_tenant_isolation_rls expects. `SET LOCAL` is scoped to the transaction,
 * so the settings cannot leak to the next request that borrows the connection.
 */
export async function withTenantTransaction<T>(
  context: TenantTransactionContext,
  handler: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT set_config('app.current_user_id', $1, true)", [
      context.userId,
    ]);
    await client.query(
      "SELECT set_config('app.current_organization_id', $1, true)",
      [context.organizationId ?? ""],
    );
    const result = await handler(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
