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
