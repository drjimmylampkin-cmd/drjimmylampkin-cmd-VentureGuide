import type { Express, Request, Response } from "express";
import { eq } from "drizzle-orm";
import { createUser, getUserByEmail } from "../auth";
import { db } from "../db";
import { users } from "@shared/schema";
import { captureException } from "../lib/observability";
import { issueEmailVerification } from "../services/email-verification";
import { consumeAuthActionLimit } from "../services/auth-abuse.service";
import { recordAuthEvent } from "../services/security-token.service";

function validPassword(value: string): boolean {
  return value.length >= 12 && /[A-Z]/.test(value) && /[a-z]/.test(value) && /[0-9]/.test(value) && /[^A-Za-z0-9]/.test(value);
}

function origin(req: Request): string {
  const header = req.headers.origin;
  const value = Array.isArray(header) ? header[0] : header;
  return value ?? `${req.protocol}://${req.get("host")}`;
}

export function registerSecureRegistration(app: Express): void {
  app.post("/api/auth/register", async (req: Request, res: Response) => {
    const requestId = (req as Request & { requestId?: string }).requestId;
    try {
      const username = typeof req.body?.username === "string" ? req.body.username.trim().toLowerCase() : "";
      const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
      const password = typeof req.body?.password === "string" ? req.body.password : "";
      if (!/^[a-z0-9_]{3,50}$/.test(username) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !validPassword(password)) {
        return res.status(400).json({ error: "Registration requires a valid username, email, and a 12-character mixed password." });
      }

      const limit = await consumeAuthActionLimit({
        action: "verification",
        identifier: email,
        ip: req.ip,
        max: 5,
        windowSeconds: 3600,
      });
      if (!limit.allowed) {
        res.setHeader("Retry-After", String(limit.retryAfterSeconds));
        return res.status(429).json({ error: "Too many registration attempts" });
      }

      if (await getUserByEmail(email)) return res.status(409).json({ error: "Account already exists" });
      const duplicate = await db.select({ id: users.id }).from(users).where(eq(users.username, username)).limit(1);
      if (duplicate.length) return res.status(409).json({ error: "Account already exists" });

      const user = await createUser(username, email, password);
      const verification = await issueEmailVerification({ userId: user.id, email: user.email, origin: origin(req), requestId });
      await recordAuthEvent({
        userId: user.id,
        eventType: "registration_verification_pending",
        requestId,
        ip: req.ip,
        userAgent: req.get("user-agent") ?? undefined,
        metadata: { delivery: verification.delivery },
      });
      return res.status(201).json({
        success: true,
        authenticationRequired: true,
        emailVerificationRequired: true,
        verificationDelivery: verification.delivery,
        user: { id: user.id, username: user.username, email: user.email, role: user.role, emailVerified: false },
        ...(process.env.NODE_ENV !== "production" && verification.delivery === "admin-review" ? { debug: { verificationUrl: verification.verificationUrl } } : {}),
      });
    } catch (error) {
      captureException(error, "auth.secure-registration", { requestId });
      return res.status(500).json({ error: "Registration failed" });
    }
  });
}
