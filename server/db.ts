import { drizzle } from "drizzle-orm/node-postgres";
import type { PoolClient } from "pg";
import pg from "pg";
import * as schema from "@shared/schema";
import { runtimeEnv } from "./env";

const { Pool } = pg;

const pool = new Pool({
  connectionString: runtimeEnv.DATABASE_URL,
  max: 20,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
});

/**
 * When set, every pooled connection switches to a least-privilege role before
 * the application uses it, so the FORCE ROW LEVEL SECURITY policies added in
 * 0013/0017 are actually evaluated — a table owner bypasses them otherwise.
 * The role name is validated as a bare identifier by the env schema and quoted
 * here because SET ROLE takes no bind parameters.
 *
 * Prerequisite before enabling: every request path that touches tenant data
 * must run inside withTenantTransaction, otherwise the policies see no
 * app.current_user_id and correctly return nothing.
 */
const runtimeRole = runtimeEnv.DATABASE_RUNTIME_ROLE;
if (runtimeRole) {
  pool.on("connect", (client) => {
    // pg queues per client, so this runs before any application query.
    client.query(`SET ROLE "${runtimeRole}"`).catch((error: unknown) => {
      client.emit("error", error as Error);
    });
  });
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
