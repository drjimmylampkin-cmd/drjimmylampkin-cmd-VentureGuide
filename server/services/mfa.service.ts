/**
 * MFA Service — TOTP-based multi-factor authentication using RFC 6238.
 *
 * Flow:
 *  1. User calls POST /api/auth/mfa/setup  → receives secret + QR code URI
 *  2. User scans QR code with authenticator app
 *  3. User calls POST /api/auth/mfa/verify with a TOTP token to confirm and enable MFA
 *  4. On subsequent logins the session is marked `mfaPending = true` after password check;
 *     user must call POST /api/auth/mfa/confirm to fully authenticate.
 *  5. User can call DELETE /api/auth/mfa to disable MFA (requires a valid TOTP token).
 */
import { generateSecret, generateURI, verifySync } from "otplib";
import QRCode from "qrcode";

const ISSUER = process.env.APP_NAME ?? "VentureGuide";

/**
 * Generate a new TOTP secret and a QR code data-URI for the user's authenticator app.
 * The secret must be stored server-side only after the user confirms it with a valid token.
 */
export async function generateMfaSetup(
  userEmail: string
): Promise<{ secret: string; qrCodeDataUri: string; otpAuthUrl: string }> {
  const secret = generateSecret();
  const otpAuthUrl = generateURI({ issuer: ISSUER, label: userEmail, secret });
  const qrCodeDataUri = await QRCode.toDataURL(otpAuthUrl);
  return { secret, qrCodeDataUri, otpAuthUrl };
}

/**
 * Validate a TOTP token against the stored secret.
 * Returns true if the token is valid within the time-step window.
 */
export function verifyMfaToken(token: string, secret: string): boolean {
  try {
    const result = verifySync({ token, secret });
    return result.valid;
  } catch {
    return false;
  }
}
