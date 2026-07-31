import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import { pool } from "../db";
import { runtimeEnv } from "../env";
import { hashSecurityToken } from "./security-token.service";

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function encryptionKey(): Buffer {
  const raw = process.env.MFA_ENCRYPTION_KEY?.trim();
  if (!raw && runtimeEnv.NODE_ENV === "production") {
    throw new Error("MFA_ENCRYPTION_KEY is required in production");
  }
  return createHash("sha256")
    .update(
      raw ||
        runtimeEnv.SESSION_SECRET ||
        "ventureguide-development-mfa-key",
    )
    .digest();
}

function encodeBase32(buffer: Buffer): string {
  let bits = "";
  for (const byte of buffer) bits += byte.toString(2).padStart(8, "0");
  let output = "";
  for (let index = 0; index < bits.length; index += 5) {
    const chunk = bits.slice(index, index + 5).padEnd(5, "0");
    output += BASE32_ALPHABET[Number.parseInt(chunk, 2)];
  }
  return output;
}

function decodeBase32(value: string): Buffer {
  const normalized = value.toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = "";
  for (const char of normalized) {
    const index = BASE32_ALPHABET.indexOf(char);
    if (index < 0) throw new Error("Invalid base32 secret");
    bits += index.toString(2).padStart(5, "0");
  }
  const bytes: number[] = [];
  for (let index = 0; index + 8 <= bits.length; index += 8) {
    bytes.push(Number.parseInt(bits.slice(index, index + 8), 2));
  }
  return Buffer.from(bytes);
}

function encryptSecret(secret: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const ciphertext = Buffer.concat([
    cipher.update(secret, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return [iv, tag, ciphertext]
    .map((part) => part.toString("base64url"))
    .join(".");
}

function decryptSecret(ciphertext: string): string {
  const [ivEncoded, tagEncoded, bodyEncoded] = ciphertext.split(".");
  if (!ivEncoded || !tagEncoded || !bodyEncoded) {
    throw new Error("Invalid MFA secret ciphertext");
  }
  const decipher = createDecipheriv(
    "aes-256-gcm",
    encryptionKey(),
    Buffer.from(ivEncoded, "base64url"),
  );
  decipher.setAuthTag(Buffer.from(tagEncoded, "base64url"));
  return Buffer.concat([
    decipher.update(Buffer.from(bodyEncoded, "base64url")),
    decipher.final(),
  ]).toString("utf8");
}

function hotp(secret: string, counter: number): string {
  const counterBuffer = Buffer.alloc(8);
  counterBuffer.writeBigUInt64BE(BigInt(counter));
  const digest = createHmac("sha1", decodeBase32(secret))
    .update(counterBuffer)
    .digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const value =
    ((digest[offset] & 0x7f) << 24) |
    ((digest[offset + 1] & 0xff) << 16) |
    ((digest[offset + 2] & 0xff) << 8) |
    (digest[offset + 3] & 0xff);
  return String(value % 1_000_000).padStart(6, "0");
}

export function verifyTotp(
  secret: string,
  code: string,
  now = Date.now(),
): boolean {
  const normalized = code.replace(/\s/g, "");
  if (!/^\d{6}$/.test(normalized)) return false;
  const counter = Math.floor(now / 30_000);
  for (const offset of [-1, 0, 1]) {
    const expected = Buffer.from(hotp(secret, counter + offset));
    const provided = Buffer.from(normalized);
    if (
      expected.length === provided.length &&
      timingSafeEqual(expected, provided)
    ) {
      return true;
    }
  }
  return false;
}

function generateRecoveryCodes(): string[] {
  return Array.from(
    { length: 10 },
    () =>
      randomBytes(6)
        .toString("hex")
        .toUpperCase()
        .match(/.{1,4}/g)
        ?.join("-") ?? "",
  );
}

export function mfaRequiredForRole(role: string): boolean {
  if (role !== "admin" && role !== "developer") return false;
  // Privileged MFA is a production invariant, not an environment toggle that
  // can be accidentally disabled by copying a development .env file.
  if (runtimeEnv.NODE_ENV === "production") return true;
  return process.env.MFA_ENFORCE_PRIVILEGED === "true";
}

export async function beginTotpEnrollment(input: {
  userId: string;
  accountLabel: string;
}): Promise<{ secret: string; otpauthUri: string }> {
  const secret = encodeBase32(randomBytes(20));
  const encrypted = encryptSecret(secret);
  const written = await pool.query(
    `
      INSERT INTO mfa_factors (
        user_id, factor_type, secret_ciphertext, recovery_code_hashes,
        enabled, created_at, verified_at, disabled_at
      ) VALUES ($1, 'totp', $2, '[]'::jsonb, false, now(), NULL, NULL)
      ON CONFLICT (user_id)
      DO UPDATE SET
        factor_type = 'totp',
        secret_ciphertext = EXCLUDED.secret_ciphertext,
        recovery_code_hashes = '[]'::jsonb,
        enabled = false,
        created_at = now(),
        verified_at = NULL,
        disabled_at = NULL,
        factor_version = mfa_factors.factor_version + 1
      WHERE mfa_factors.enabled = false
         OR mfa_factors.disabled_at IS NOT NULL
    `,
    [input.userId, encrypted],
  );
  if (written.rowCount !== 1) {
    throw new Error("An enabled MFA factor cannot be overwritten");
  }
  const issuer = encodeURIComponent("VentureGuide");
  const label = encodeURIComponent(`VentureGuide:${input.accountLabel}`);
  return {
    secret,
    otpauthUri:
      `otpauth://totp/${label}?secret=${secret}&issuer=${issuer}` +
      "&algorithm=SHA1&digits=6&period=30",
  };
}

export async function verifyTotpEnrollment(input: {
  userId: string;
  code: string;
}): Promise<{ verified: boolean; recoveryCodes?: string[] }> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query<{ secret_ciphertext: string }>(
      `
        SELECT secret_ciphertext
        FROM mfa_factors
        WHERE user_id = $1
          AND enabled = false
          AND disabled_at IS NULL
        FOR UPDATE
      `,
      [input.userId],
    );
    const row = result.rows[0];
    if (
      !row ||
      !verifyTotp(decryptSecret(row.secret_ciphertext), input.code)
    ) {
      await client.query("ROLLBACK");
      return { verified: false };
    }

    const recoveryCodes = generateRecoveryCodes();
    const hashes = recoveryCodes.map((code) =>
      hashSecurityToken(`recovery:${code}`),
    );
    const updated = await client.query(
      `
        UPDATE mfa_factors
        SET enabled = true,
            recovery_code_hashes = $2::jsonb,
            verified_at = now(),
            disabled_at = NULL,
            factor_version = factor_version + 1
        WHERE user_id = $1
          AND enabled = false
          AND disabled_at IS NULL
      `,
      [input.userId, JSON.stringify(hashes)],
    );
    if (updated.rowCount !== 1) {
      throw new Error("MFA enrollment was completed concurrently");
    }
    await client.query("COMMIT");
    return { verified: true, recoveryCodes };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export interface MfaStatus {
  configured: boolean;
  enabled: boolean;
  verifiedAt: Date | null;
  lastUsedAt: Date | null;
  /**
   * Increments whenever the factor is re-enrolled, verified, or disabled.
   * Sessions carry the version they authenticated against so a factor change
   * invalidates them instead of leaving a session verified by a stale factor.
   */
  factorVersion: number;
}

export async function getMfaStatus(userId: string): Promise<MfaStatus> {
  const result = await pool.query<{
    enabled: boolean;
    verified_at: Date | null;
    last_used_at: Date | null;
    factor_version: number;
  }>(
    `
      SELECT enabled, verified_at, last_used_at, factor_version
      FROM mfa_factors
      WHERE user_id = $1 AND disabled_at IS NULL
      LIMIT 1
    `,
    [userId],
  );
  const row = result.rows[0];
  return {
    configured: Boolean(row),
    enabled: Boolean(row?.enabled),
    verifiedAt: row?.verified_at ?? null,
    lastUsedAt: row?.last_used_at ?? null,
    factorVersion: Number(row?.factor_version ?? 0),
  };
}

export async function verifyMfaCode(input: {
  userId: string;
  code: string;
}): Promise<{
  verified: boolean;
  method?: "totp" | "recovery";
  factorVersion?: number;
}> {
  const result = await pool.query<{
    secret_ciphertext: string;
    enabled: boolean;
    factor_version: number;
  }>(
    `
      SELECT secret_ciphertext, enabled, factor_version
      FROM mfa_factors
      WHERE user_id = $1
        AND enabled = true
        AND disabled_at IS NULL
      LIMIT 1
    `,
    [input.userId],
  );
  const row = result.rows[0];
  if (!row?.enabled) return { verified: false };

  if (verifyTotp(decryptSecret(row.secret_ciphertext), input.code)) {
    await pool.query(
      `UPDATE mfa_factors SET last_used_at = now() WHERE user_id = $1`,
      [input.userId],
    );
    return {
      verified: true,
      method: "totp",
      factorVersion: Number(row.factor_version),
    };
  }

  const recoveryHash = hashSecurityToken(
    `recovery:${input.code.trim().toUpperCase()}`,
  );
  // Remove the recovery code in a single row-locked UPDATE. This prevents
  // concurrent requests from restoring one another's consumed code.
  const recovered = await pool.query(
    `
      UPDATE mfa_factors
      SET recovery_code_hashes = (
            SELECT COALESCE(jsonb_agg(code), '[]'::jsonb)
            FROM jsonb_array_elements(recovery_code_hashes) AS codes(code)
            WHERE code #>> '{}' <> $2
          ),
          last_used_at = now()
      WHERE user_id = $1
        AND enabled = true
        AND disabled_at IS NULL
        AND recovery_code_hashes ? $2
    `,
    [input.userId, recoveryHash],
  );
  return recovered.rowCount === 1
    ? {
        verified: true,
        method: "recovery",
        factorVersion: Number(row.factor_version),
      }
    : { verified: false };
}

export async function disableMfa(userId: string): Promise<boolean> {
  const result = await pool.query(
    `
      UPDATE mfa_factors
      SET enabled = false,
          recovery_code_hashes = '[]'::jsonb,
          disabled_at = now(),
          factor_version = factor_version + 1
      WHERE user_id = $1 AND disabled_at IS NULL
    `,
    [userId],
  );
  return result.rowCount === 1;
}
