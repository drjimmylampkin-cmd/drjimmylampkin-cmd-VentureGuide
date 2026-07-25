import { pool } from "../db";
import {
  hashSecurityToken,
  type SecurityTokenPurpose,
} from "./security-token.service";

export async function inspectActiveSecurityToken(input: {
  token: string;
  purpose: SecurityTokenPurpose;
}): Promise<{
  tokenId: string;
  userId: string;
  familyId: string;
  metadata: Record<string, unknown>;
} | null> {
  const result = await pool.query<{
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
      LIMIT 1
    `,
    [hashSecurityToken(input.token), input.purpose],
  );
  const row = result.rows[0];
  return row
    ? {
        tokenId: row.id,
        userId: row.user_id,
        familyId: row.family_id,
        metadata: row.metadata ?? {},
      }
    : null;
}

export async function markSecurityTokenUsed(tokenId: string): Promise<boolean> {
  const result = await pool.query(
    `
      UPDATE security_tokens
      SET used_at = now()
      WHERE id = $1
        AND used_at IS NULL
        AND revoked_at IS NULL
        AND expires_at > now()
    `,
    [tokenId],
  );
  return result.rowCount === 1;
}
