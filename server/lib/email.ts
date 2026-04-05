/**
 * Transactional email service.
 *
 * Uses Nodemailer with an SMTP transport. Configure the following environment
 * variables to enable email delivery:
 *
 *   SMTP_HOST      — SMTP server hostname (e.g. smtp.sendgrid.net)
 *   SMTP_PORT      — SMTP port, defaults to 587
 *   SMTP_SECURE    — "true" for port 465 (TLS); omit or "false" for STARTTLS
 *   SMTP_USER      — SMTP authentication username / API key
 *   SMTP_PASS      — SMTP authentication password / API secret
 *   EMAIL_FROM     — Sender address shown to recipients
 *   APP_URL        — Public base URL used to build links in emails
 *
 * When SMTP_HOST is not set the functions log a warning and return without
 * sending so that registration and password-reset flows still succeed in
 * local/CI environments.
 */
import nodemailer from "nodemailer";
import pRetry from "p-retry";

interface EmailOptions {
  to: string;
  subject: string;
  text: string;
  html: string;
}

function buildTransport() {
  const host = process.env.SMTP_HOST;
  if (!host) return null;

  return nodemailer.createTransport({
    host,
    port: parseInt(process.env.SMTP_PORT ?? "587", 10),
    secure: process.env.SMTP_SECURE === "true",
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

export async function sendEmail(options: EmailOptions): Promise<void> {
  const transport = buildTransport();
  if (!transport) {
    console.warn(
      "[email] SMTP not configured — email not sent. " +
      "Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, and EMAIL_FROM to enable transactional email."
    );
    return;
  }

  await pRetry(
    () =>
      transport.sendMail({
        from: process.env.EMAIL_FROM ?? "noreply@ventureguide.app",
        to: options.to,
        subject: options.subject,
        text: options.text,
        html: options.html,
      }),
    {
      retries: 3,
      minTimeout: 500,
      factor: 2,
      onFailedAttempt: ({ error, attemptNumber, retriesLeft }) => {
        console.warn(
          `[email] Attempt ${attemptNumber} failed (${retriesLeft} retries left): ${error.message}`
        );
      },
    }
  );
}

export async function sendPasswordResetEmail(
  to: string,
  token: string
): Promise<void> {
  const appUrl = (process.env.APP_URL ?? "http://localhost:5000").replace(/\/$/, "");
  const resetUrl = `${appUrl}/reset-password?token=${encodeURIComponent(token)}`;

  await sendEmail({
    to,
    subject: "Reset your VentureGuide password",
    text:
      "You requested a password reset for your VentureGuide account.\n\n" +
      `Reset your password here:\n${resetUrl}\n\n` +
      "This link expires in 1 hour.\n\n" +
      "If you did not request a password reset you can safely ignore this email.",
    html:
      "<p>You requested a password reset for your VentureGuide account.</p>" +
      `<p><a href="${resetUrl}">Reset your password</a></p>` +
      "<p>This link expires in 1 hour.</p>" +
      "<p>If you did not request a password reset you can safely ignore this email.</p>",
  });
}

export async function sendVerificationEmail(
  to: string,
  token: string
): Promise<void> {
  const appUrl = (process.env.APP_URL ?? "http://localhost:5000").replace(/\/$/, "");
  const verifyUrl = `${appUrl}/verify-email?token=${encodeURIComponent(token)}`;

  await sendEmail({
    to,
    subject: "Verify your VentureGuide email address",
    text:
      "Welcome to VentureGuide! Please verify your email address by visiting:\n\n" +
      `${verifyUrl}\n\n` +
      "If you did not create an account you can safely ignore this email.",
    html:
      "<p>Welcome to VentureGuide! Please verify your email address.</p>" +
      `<p><a href="${verifyUrl}">Verify email address</a></p>` +
      "<p>If you did not create an account you can safely ignore this email.</p>",
  });
}
