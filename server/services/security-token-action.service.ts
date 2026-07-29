import type { PoolClient } from "pg";
import { pool } from "../db";
import {
  hashSecurityToken,
  type SecurityTokenPurpose,
} from "./security-token.service";

export interface LockedSecurityToken {
  tokenId: string;
  userId: string;
  familyId: string;
  metadata: Record<string, unknown>;
}

/**
 * Consume a one-time security token in the same database transaction as its
 * protected state change. If the action fails, the token remains usable; if
 * two requests race, only the holder of the row lock can commit the action.
 */
export async function consumeSecurityTokenWithAction<T>(input: {
  token: string;
  purpose: SecurityTokenPurpose;
  action: (
    client: PoolClient,
    securityToken: LockedSecurityToken,
  ) => Promise<T>;
}): Promise<{ token: LockedSecurityToken; result: T } | null> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const found = await client.query<{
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
      [hashSecurityToken(input.token), input.purpose],
    );
    const row = found.rows[0];
    if (!row) {
      await client.query("ROLLBACK");
      return null;
    }

    const securityToken: LockedSecurityToken = {
      tokenId: row.id,
      userId: row.user_id,
      familyId: row.family_id,
      metadata: row.metadata ?? {},
    };
    const result = await input.action(client, securityToken);
    const used = await client.query(
      `
        UPDATE security_tokens
        SET used_at = now()
        WHERE id = $1
          AND used_at IS NULL
          AND revoked_at IS NULL
          AND expires_at > now()
      `,
      [securityToken.tokenId],
    );
    if (used.rowCount !== 1) {
      throw new Error("Security token was consumed concurrently");
    }

    await client.query("COMMIT");
    return { token: securityToken, result };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
