import { createHash, randomBytes, randomUUID } from "node:crypto";
import { pool } from "../db";
import { runtimeEnv } from "../env";

export type SecurityTokenPurpose =
  | "password_reset"
  | "email_verification"
  | "mfa_login"
  | "admin_invitation";

function tokenPepper(): string {
  const configured = process.env.AUTH_TOKEN_PEPPER?.trim();
  if (configured) return configured;
  if (runtimeEnv.NODE_ENV === "production") {
    throw new Error("AUTH_TOKEN_PEPPER is required in production");
  }
  return runtimeEnv.SESSION_SECRET ?? "ventureguide-development-token-pepper";
}

export function hashSecurityToken(token: string): string {
  return createHash("sha256")
    .update(`${tokenPepper()}:${token}`)
    .digest("hex");
}

export function hashRequestFingerprint(value: string | undefined): string | null {
  if (!value) return null;
  return createHash("sha256")
    .update(`${tokenPepper()}:${value}`)
    .digest("hex");
}

export function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return "***";
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}${"*".repeat(Math.max(3, local.length - visible.length))}@${domain}`;
}

export async function issueSecurityToken(input: {
  userId: string;
  purpose: SecurityTokenPurpose;
  expiresInMs: number;
  requestIp?: string;
  userAgent?: string;
  metadata?: Record<string, unknown>;
  revokeExisting?: boolean;
}): Promise<{
  token: string;
  tokenId: string;
  familyId: string;
  expiresAt: Date;
}> {
  const token = randomBytes(32).toString("base64url");
  const tokenHash = hashSecurityToken(token);
  const tokenId = randomUUID();
  const familyId = randomUUID();
  const expiresAt = new Date(Date.now() + Math.max(60_000, input.expiresInMs));
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    if (input.revokeExisting !== false) {
      await client.query(
        `
          UPDATE security_tokens
          SET revoked_at = now()
          WHERE user_id = $1
            AND purpose = $2
            AND used_at IS NULL
            AND revoked_at IS NULL
        `,
        [input.userId, input.purpose],
      );
    }

    await client.query(
      `
        INSERT INTO security_tokens (
          id, user_id, purpose, token_hash, family_id,
          request_ip_hash, device_hash, metadata, expires_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9)
      `,
      [
        tokenId,
        input.userId,
        input.purpose,
        tokenHash,
        familyId,
        hashRequestFingerprint(input.requestIp),
        hashRequestFingerprint(input.userAgent),
        JSON.stringify(input.metadata ?? {}),
        expiresAt,
      ],
    );
    await client.query("COMMIT");
    return { token, tokenId, familyId, expiresAt };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function consumeSecurityToken(input: {
  token: string;
  purpose: SecurityTokenPurpose;
}): Promise<{
  tokenId: string;
  userId: string;
  familyId: string;
  metadata: Record<string, unknown>;
} | null> {
  const tokenHash = hashSecurityToken(input.token);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query<{
      id: string;
      user_id: string;
      family_id: string;
      metadata: Record<string, unknown>;
    }>(
      `
        SELECT id, user_id, family_id, metadata
        FROM security_tokens
        WHERE token_hash = $1
          AND purpose = $2
          AND used_at IS NULL
          AND revoked_at IS NULL
          AND expires_at > now()
        FOR UPDATE
      `,
      [tokenHash, input.purpose],
    );
    const row = result.rows[0];
    if (!row) {
      await client.query("ROLLBACK");
      return null;
    }

    const used = await client.query(
      `
        UPDATE security_tokens
        SET used_at = now()
        WHERE id = $1 AND used_at IS NULL AND revoked_at IS NULL
      `,
      [row.id],
    );
    if (used.rowCount !== 1) {
      await client.query("ROLLBACK");
      return null;
    }

    await client.query("COMMIT");
    return {
      tokenId: row.id,
      userId: row.user_id,
      familyId: row.family_id,
      metadata: row.metadata ?? {},
    };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function revokeSecurityTokens(input: {
  userId: string;
  purpose?: SecurityTokenPurpose;
  exceptTokenId?: string;
}): Promise<number> {
  const result = await pool.query(
    `
      UPDATE security_tokens
      SET revoked_at = now()
      WHERE user_id = $1
        AND ($2::text IS NULL OR purpose = $2)
        AND ($3::uuid IS NULL OR id <> $3)
        AND used_at IS NULL
        AND revoked_at IS NULL
    `,
    [input.userId, input.purpose ?? null, input.exceptTokenId ?? null],
  );
  return result.rowCount ?? 0;
}

export async function getActiveSecurityTokenMetadata(input: {
  userId: string;
  purpose: SecurityTokenPurpose;
}): Promise<{
  tokenId: string;
  issuedAt: Date;
  expiresAt: Date;
  requestIpHash: string | null;
  deviceHash: string | null;
} | null> {
  const result = await pool.query<{
    id: string;
    issued_at: Date;
    expires_at: Date;
    request_ip_hash: string | null;
    device_hash: string | null;
  }>(
    `
      SELECT id, issued_at, expires_at, request_ip_hash, device_hash
      FROM security_tokens
      WHERE user_id = $1
        AND purpose = $2
        AND used_at IS NULL
        AND revoked_at IS NULL
        AND expires_at > now()
      ORDER BY issued_at DESC
      LIMIT 1
    `,
    [input.userId, input.purpose],
  );
  const row = result.rows[0];
  return row
    ? {
        tokenId: row.id,
        issuedAt: row.issued_at,
        expiresAt: row.expires_at,
        requestIpHash: row.request_ip_hash,
        deviceHash: row.device_hash,
      }
    : null;
}

export async function recordAuthEvent(input: {
  userId?: string | null;
  eventType: string;
  requestId?: string;
  ip?: string;
  userAgent?: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  await pool.query(
    `
      INSERT INTO auth_events (
        user_id, event_type, request_id, ip_hash, user_agent_hash, metadata
      ) VALUES ($1, $2, $3, $4, $5, $6::jsonb)
    `,
    [
      input.userId ?? null,
      input.eventType,
      input.requestId ?? null,
      hashRequestFingerprint(input.ip),
      hashRequestFingerprint(input.userAgent),
      JSON.stringify(input.metadata ?? {}),
    ],
  );
}

export async function revokeUserSessions(userId: string): Promise<number> {
  try {
    const result = await pool.query(
      `
        DELETE FROM "session"
        WHERE sess->>'userId' = $1
      `,
      [userId],
    );
    return result.rowCount ?? 0;
  } catch (error) {
    const code =
      error && typeof error === "object" && "code" in error
        ? String((error as { code?: unknown }).code)
        : "";
    if (code === "42P01") return 0;
    throw error;
  }
}
