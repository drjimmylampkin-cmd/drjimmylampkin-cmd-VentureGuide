import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "@shared/schema";
import { DB_CONFIG } from "./config/constants";

const { Pool } = pg;

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL environment variable is required");
}

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: DB_CONFIG.POOL_MAX,
  idleTimeoutMillis: DB_CONFIG.IDLE_TIMEOUT_MS,
  connectionTimeoutMillis: DB_CONFIG.CONNECT_TIMEOUT_MS,
});

// Graceful shutdown: drain pool on SIGTERM so connections are released cleanly
process.on("SIGTERM", () => {
  pool.end().catch(() => {});
});

export const db = drizzle(pool, { schema });
