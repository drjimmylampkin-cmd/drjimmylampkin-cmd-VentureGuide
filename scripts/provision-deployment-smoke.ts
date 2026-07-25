#!/usr/bin/env tsx
import { randomBytes } from "node:crypto";
import { pool } from "../server/db";
import { hashPassword } from "../server/lib/passwords";
import { recordAuthEvent } from "../server/services/security-token.service";

const username = (process.env.SMOKE_ACCOUNT_USERNAME ?? "deployment-smoke")
  .trim()
  .toLowerCase();
const email = process.env.SMOKE_ACCOUNT_EMAIL?.trim().toLowerCase();
const suppliedPassword = process.env.SMOKE_ACCOUNT_PASSWORD?.trim();
const rotate = process.env.SMOKE_ACCOUNT_ROTATE === "true";

if (!/^[a-z0-9_-]{3,50}$/.test(username)) {
  throw new Error("SMOKE_ACCOUNT_USERNAME must be 3-50 lowercase letters, numbers, underscores, or hyphens");
}
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  throw new Error("SMOKE_ACCOUNT_EMAIL is required and must be valid");
}
const validatedEmail = email;

const generated = !suppliedPassword;
const password = suppliedPassword || `${randomBytes(24).toString("base64url")}Aa1!`;
if (
  password.length < 20 ||
  !/[A-Z]/.test(password) ||
  !/[a-z]/.test(password) ||
  !/[0-9]/.test(password) ||
  !/[^A-Za-z0-9]/.test(password)
) {
  throw new Error("SMOKE_ACCOUNT_PASSWORD must contain at least 20 mixed characters");
}

async function main(): Promise<void> {
  const passwordHash = await hashPassword(password);
  const client = await pool.connect();
  let userId = "";
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext('ventureguide.deployment-smoke'))");
    const existing = await client.query<{ id: string; role: string }>(
      `SELECT id, role FROM users WHERE lower(username) = $1 OR lower(email) = $2 LIMIT 1 FOR UPDATE`,
      [username, validatedEmail],
    );
    const row = existing.rows[0];
    if (row && row.role !== "deployment_smoke") {
      throw new Error("The requested username or email belongs to a non-smoke account");
    }
    if (row && !rotate) {
      throw new Error("Deployment smoke account already exists; set SMOKE_ACCOUNT_ROTATE=true to rotate it");
    }

    if (row) {
      userId = row.id;
      await client.query(
        `
          UPDATE users
          SET username = $2,
              email = $3,
              password = $4,
              role = 'deployment_smoke',
              email_verified = 'true'
          WHERE id = $1
        `,
        [userId, username, validatedEmail, passwordHash],
      );
      await client.query(`DELETE FROM "session" WHERE sess->>'userId' = $1`, [userId]).catch(() => undefined);
    } else {
      const inserted = await client.query<{ id: string }>(
        `
          INSERT INTO users (id, username, email, password, role, email_verified)
          VALUES (gen_random_uuid(), $1, $2, $3, 'deployment_smoke', 'true')
          RETURNING id
        `,
        [username, validatedEmail, passwordHash],
      );
      userId = inserted.rows[0].id;
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }

  await recordAuthEvent({
    userId,
    eventType: rotate ? "deployment_smoke_rotated" : "deployment_smoke_created",
    metadata: { username, email: validatedEmail },
  });

  console.log(
    JSON.stringify(
      {
        ok: true,
        userId,
        username,
        email: validatedEmail,
        password: generated ? password : undefined,
        generatedPasswordShownOnce: generated,
        allowedUse: "Release verification and operations health only",
        prohibitedUse: "Interactive administration, billing, user management, and content management",
      },
      null,
      2,
    ),
  );
  await pool.end();
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
