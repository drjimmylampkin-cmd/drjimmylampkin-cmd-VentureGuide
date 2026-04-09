import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "@shared/schema";
import { runtimeEnv } from "./env";

const { Pool } = pg;

const pool = new Pool({
  connectionString: runtimeEnv.DATABASE_URL,
});

export const db = drizzle(pool, { schema });
