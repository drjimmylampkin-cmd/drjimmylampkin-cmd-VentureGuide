import bcrypt from "bcryptjs";

/**
 * Single source of truth for the bcrypt cost factor.
 *
 * 12 rounds is the OWASP-recommended minimum as of 2024 and roughly maps
 * to ~250ms per hash on a modern x86 server. Bumping above 13 starts to
 * be noticeable for users on slow client hardware during registration.
 */
export const BCRYPT_COST = 12;

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, BCRYPT_COST);
}

export async function verifyPassword(
  plain: string,
  hash: string,
): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}
