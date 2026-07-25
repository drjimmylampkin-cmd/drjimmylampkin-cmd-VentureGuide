#!/usr/bin/env tsx
import { randomBytes, randomUUID } from "node:crypto";
import { pool } from "../server/db";
import { hashPassword } from "../server/lib/passwords";
import {
  hashSecurityToken,
  recordAuthEvent,
} from "../server/services/security-token.service";

const username = process.env.BOOTSTRAP_ADMIN_USERNAME?.trim().toLowerCase();
const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
const baseUrl = (
  process.env.BOOTSTRAP_BASE_URL ??
  process.env.PASSWORD_RESET_BASE_URL ??
  ""
).replace(/\/$/, "");

if (!username || !/^[a-z0-9_]{3,50}$/.test(username)) {
  throw new Error("BOOTSTRAP_ADMIN_USERNAME must be 3-50 lowercase letters, numbers, or underscores");
}
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  throw new Error("BOOTSTRAP_ADMIN_EMAIL must be a valid email address");
}
if (!baseUrl || !/^https:\/\//.test(baseUrl)) {
  throw new Error("BOOTSTRAP_BASE_URL or PASSWORD_RESET_BASE_URL must be an HTTPS URL");
}
const validatedUsername = username;
const validatedEmail = email;

async function main(): Promise<void> {
  const client = await pool.connect();
  let userId = "";
  let invitationToken = "";
  let expiresAt = new Date();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext('ventureguide.bootstrap.admin'))");

    const completed = await client.query(
      `SELECT completed_at FROM bootstrap_state WHERE key = 'initial_admin' LIMIT 1`,
    );
    if (completed.rowCount) {
      throw new Error("Administrator bootstrap has already been completed and is permanently disabled");
    }

    const privileged = await client.query(
      `SELECT id FROM users WHERE role IN ('admin', 'developer') LIMIT 1`,
    );
    if (privileged.rowCount) {
      throw new Error("A privileged account already exists; bootstrap is not permitted");
    }

    const duplicate = await client.query(
      `SELECT id FROM users WHERE lower(username) = $1 OR lower(email) = $2 LIMIT 1`,
      [validatedUsername, validatedEmail],
    );
    if (duplicate.rowCount) {
      throw new Error("Bootstrap username or email is already in use");
    }

    const inaccessiblePassword = randomBytes(48).toString("base64url");
    const passwordHash = await hashPassword(inaccessiblePassword);
    const inserted = await client.query<{ id: string }>(
      `
        INSERT INTO users (id, username, email, password, role, email_verified)
        VALUES (gen_random_uuid(), $1, $2, $3, 'admin', 'false')
        RETURNING id
      `,
      [validatedUsername, validatedEmail, passwordHash],
    );
    userId = inserted.rows[0].id;

    invitationToken = randomBytes(32).toString("base64url");
    expiresAt = new Date(Date.now() + 24 * 60 * 60_000);
    const tokenId = randomUUID();
    const familyId = randomUUID();
    await client.query(
      `
        INSERT INTO security_tokens (
          id, user_id, purpose, token_hash, family_id, metadata, expires_at
        ) VALUES ($1, $2, 'admin_invitation', $3, $4, $5::jsonb, $6)
      `,
      [
        tokenId,
        userId,
        hashSecurityToken(invitationToken),
        familyId,
        JSON.stringify({ username: validatedUsername, email: validatedEmail, bootstrap: true }),
        expiresAt,
      ],
    );

    await client.query(
      `
        INSERT INTO bootstrap_state (key, completed_at, completed_by, metadata)
        VALUES ('initial_admin', now(), $1, $2::jsonb)
      `,
      [userId, JSON.stringify({ username: validatedUsername, email: validatedEmail, tokenId })],
    );

    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }

  await recordAuthEvent({
    userId,
    eventType: "initial_admin_invitation_created",
    metadata: { username: validatedUsername, email: validatedEmail, expiresAt: expiresAt.toISOString() },
  });

  console.log(
    JSON.stringify(
      {
        ok: true,
        username: validatedUsername,
        email: validatedEmail,
        expiresAt: expiresAt.toISOString(),
        invitationUrl: `${baseUrl}/admin-invitation?token=${encodeURIComponent(invitationToken)}`,
        nextSteps: [
          "Open the invitation URL over a trusted channel.",
          "Set a unique administrator password.",
          "Enroll TOTP MFA before accessing privileged endpoints.",
          "Delete terminal output containing the invitation URL.",
        ],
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
