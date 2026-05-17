import type { Express, Request, Response } from "express";
import { db } from "../db";
import { users as usersTable } from "@shared/schema";
import {
  authenticateUser,
  getUserById,
  createUser,
  getUserByEmail,
} from "../auth";
import { hasPermission } from "../roleConfig";
import { eq } from "drizzle-orm";
import { eventBus } from "../lib/event-bus";
import { captureException, captureMessage } from "../lib/observability";
import {
  buildPasswordResetUrl,
  deliverPasswordResetEmail,
  isPrivilegedSupportSession,
} from "../services/password-reset";
import { hashPassword } from "../lib/passwords";
import { issueEmailVerification } from "../services/email-verification";
import { randomBytes } from "crypto";

const PASSWORD_RULES_MESSAGE =
  "Password must be at least 8 characters and contain uppercase, lowercase, and a number";
const PASSWORD_RESET_SUCCESS_MESSAGE =
  "If that email exists, a reset link has been sent.";

function isStrongPassword(password: string): boolean {
  return (
    password.length >= 8 &&
    /[A-Z]/.test(password) &&
    /[a-z]/.test(password) &&
    /[0-9]/.test(password)
  );
}

function getRequestOrigin(req: Request): string {
  const originHeader = req.headers.origin;
  const origin = Array.isArray(originHeader) ? originHeader[0] : originHeader;
  return origin ?? `${req.protocol}://${req.get("host")}`;
}

export function getSessionUserId(req: Request): string | null {
  return (req.session as any)?.userId || null;
}

const LOGIN_ATTEMPT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_LOGIN_ATTEMPTS = 5;
const loginAttempts = new Map<string, { count: number; firstAttempt: number }>();

function recordFailedLogin(key: string): { locked: boolean; remaining: number } {
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || now - entry.firstAttempt > LOGIN_ATTEMPT_WINDOW_MS) {
    loginAttempts.set(key, { count: 1, firstAttempt: now });
    return { locked: false, remaining: MAX_LOGIN_ATTEMPTS - 1 };
  }
  entry.count += 1;
  if (entry.count >= MAX_LOGIN_ATTEMPTS) {
    return { locked: true, remaining: 0 };
  }
  return { locked: false, remaining: MAX_LOGIN_ATTEMPTS - entry.count };
}

function isAccountLocked(key: string): boolean {
  const entry = loginAttempts.get(key);
  if (!entry) return false;
  if (Date.now() - entry.firstAttempt > LOGIN_ATTEMPT_WINDOW_MS) {
    loginAttempts.delete(key);
    return false;
  }
  return entry.count >= MAX_LOGIN_ATTEMPTS;
}

function clearLoginAttempts(key: string): void {
  loginAttempts.delete(key);
}

export function registerAuthRoutes(app: Express): void {
  app.post("/api/auth/register", async (req: Request, res: Response) => {
    const requestId = (req as Request & { requestId?: string }).requestId;
    try {
      let { username, email, password } = req.body;

      if (!username || !email || !password) {
        return res
          .status(400)
          .json({ error: "Username, email, and password are required" });
      }

      username = String(username).trim().toLowerCase();
      email = String(email).trim().toLowerCase();
      password = String(password);

      if (username.length < 3 || username.length > 50) {
        return res
          .status(400)
          .json({ error: "Username must be between 3 and 50 characters" });
      }

      if (!/^[a-zA-Z0-9_]+$/.test(username)) {
        return res.status(400).json({
          error: "Username can only contain letters, numbers, and underscores",
        });
      }

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ error: "Invalid email format" });
      }

      if (!isStrongPassword(password)) {
        return res.status(400).json({ error: PASSWORD_RULES_MESSAGE });
      }

      const existingEmail = await getUserByEmail(email);
      if (existingEmail) {
        return res.status(400).json({ error: "Email already in use" });
      }

      const existingUsername = await db
        .select()
        .from(usersTable)
        .where(eq(usersTable.username, username))
        .limit(1);

      if (existingUsername.length > 0) {
        return res.status(400).json({ error: "Username already taken" });
      }

      const user = await createUser(username, email, password);
      let verificationDelivery: "email" | "admin-review" = "admin-review";
      let verificationUrl: string | undefined;
      try {
        const issued = await issueEmailVerification({
          userId: user.id,
          email: user.email,
          origin: getRequestOrigin(req),
          requestId,
        });
        verificationDelivery = issued.delivery;
        verificationUrl = issued.verificationUrl;
      } catch (deliveryError) {
        captureException(deliveryError, "auth.registration.email-verification", {
          email,
          requestId,
        });
      }

      return req.session.regenerate((regenerateErr) => {
        if (regenerateErr) {
          captureException(regenerateErr, "auth.session-regeneration");
          return res.status(500).json({ error: "Registration failed" });
        }

        (req.session as any).userId = user.id;
        (req.session as any).userRole = user.role;

        req.session.save((saveErr) => {
          if (saveErr) {
            captureException(saveErr, "auth.session-save");
            return res.status(500).json({ error: "Registration failed" });
          }

          eventBus.emit("user.registered", {
            userId: user.id,
            email: user.email,
            role: user.role,
          });

          return res.status(201).json({
            success: true,
            verificationDelivery,
            ...(verificationDelivery === "admin-review" &&
            verificationUrl &&
            process.env.NODE_ENV !== "production"
              ? { debug: { verificationUrl } }
              : {}),
            user: {
              id: user.id,
              username: user.username,
              email: user.email,
              role: user.role,
            },
          });
        });
      });
    } catch (error: any) {
      if (error.code === "23505") {
        return res
          .status(400)
          .json({ error: "Username or email already exists" });
      }

      captureException(error, "route.Registration");
      return res.status(500).json({ error: "Registration failed" });
    }
  });

  app.post("/api/auth/login", async (req: Request, res: Response) => {
    try {
      const { username, password } = req.body;

      if (!username || !password) {
        return res
          .status(400)
          .json({ error: "Username or email and password are required" });
      }

      const lockoutKey = String(username).trim().toLowerCase();
      if (isAccountLocked(lockoutKey)) {
        return res.status(429).json({
          error: "Account temporarily locked due to too many failed login attempts. Please try again later.",
        });
      }

      const user = await authenticateUser(username, password);

      if (!user) {
        const { locked, remaining } = recordFailedLogin(lockoutKey);
        if (locked) {
          return res.status(429).json({
            error: "Account temporarily locked due to too many failed login attempts. Please try again later.",
          });
        }
        return res.status(401).json({ error: "Invalid credentials", attemptsRemaining: remaining });
      }

      clearLoginAttempts(lockoutKey);

      return req.session.regenerate((regenerateErr) => {
        if (regenerateErr) {
          captureException(regenerateErr, "auth.session-regeneration");
          return res.status(500).json({ error: "Authentication failed" });
        }

        (req.session as any).userId = user.id;
        (req.session as any).userRole = user.role;

        req.session.save((saveErr) => {
          if (saveErr) {
            captureException(saveErr, "auth.session-save");
            return res.status(500).json({ error: "Authentication failed" });
          }

          eventBus.emit("user.loggedIn", { userId: user.id });

          return res.json({
            success: true,
            user: {
              id: user.id,
              username: user.username,
              email: user.email,
              role: user.role,
            },
          });
        });
      });
    } catch (error) {
      captureException(error, "route.Login");
      return res
        .status(500)
        .json({ error: "Authentication failed. Please try again." });
    }
  });

  app.post("/api/auth/logout", (req: Request, res: Response) => {
    req.session.destroy((err) => {
      if (err) {
        captureException(err, "auth.logout");
        return res.status(500).json({ error: "Logout failed" });
      }
      res.clearCookie("vg.sid");
      res.json({ success: true });
    });
  });

  app.get("/api/auth/me", async (req: Request, res: Response) => {
    try {
      const userId = getSessionUserId(req);

      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const user = await getUserById(userId);

      if (!user) {
        req.session.destroy(() => {});
        return res.status(404).json({ error: "User not found" });
      }

      res.json({ user });
    } catch (error) {
      captureException(error, "route.Auth check");
      res.status(500).json({ error: "Failed to get user" });
    }
  });

  app.get("/api/users", async (req: Request, res: Response) => {
    try {
      const userRole = (req.session as any)?.userRole;

      if (!userRole || !hasPermission(userRole as any, "canManageUsers")) {
        return res.status(403).json({ error: "Insufficient permissions" });
      }

      const allUsers = await db
        .select({
          id: usersTable.id,
          username: usersTable.username,
          email: usersTable.email,
          role: usersTable.role,
          createdAt: usersTable.createdAt,
        })
        .from(usersTable);

      res.json({ users: allUsers });
    } catch (error) {
      captureException(error, "route.Error fetching users");
      res.status(500).json({ error: "Failed to fetch users" });
    }
  });

  app.post("/api/auth/forgot-password", async (req: Request, res: Response) => {
    const requestId = (req as Request & { requestId?: string }).requestId;

    try {
      const email =
        typeof req.body?.email === "string"
          ? req.body.email.trim().toLowerCase()
          : "";
      if (!email) {
        return res.status(400).json({ error: "Email is required" });
      }

      const user = await getUserByEmail(email);
      const successResponse: Record<string, unknown> = {
        success: true,
        message: PASSWORD_RESET_SUCCESS_MESSAGE,
      };

      // Always respond with success to prevent email enumeration.
      if (!user) {
        return res.json(successResponse);
      }

      const token = randomBytes(32).toString("hex");
      const expiry = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

      await db
        .update(usersTable)
        .set({ passwordResetToken: token, passwordResetExpiry: expiry })
        .where(eq(usersTable.id, user.id));

      const origin = getRequestOrigin(req);
      let deliveryMode: "email" | "admin-review" = "admin-review";
      let previewUrl: string | undefined;

      try {
        const delivery = await deliverPasswordResetEmail({
          email: user.email,
          token,
          origin,
          requestId,
        });
        deliveryMode = delivery.mode;
        previewUrl = delivery.resetUrl;
      } catch (deliveryError) {
        captureException(deliveryError, "auth.forgot-password.delivery", {
          email,
          requestId,
        });
        previewUrl = buildPasswordResetUrl(token, origin);
      }

      eventBus.emit("user.passwordResetRequested", {
        userId: user.id,
        email: user.email,
        delivery: deliveryMode,
      });

      if (deliveryMode === "admin-review") {
        captureMessage(
          "warn",
          "auth.forgot-password",
          "Password reset stored for admin review because email delivery is not configured.",
          { email, requestId },
        );

        if (
          isPrivilegedSupportSession(req) &&
          previewUrl &&
          process.env.NODE_ENV !== "production"
        ) {
          successResponse.debug = {
            mode: "admin-review",
            resetUrl: previewUrl,
            expiresAt: expiry.toISOString(),
          };
        }
      }

      res.json(successResponse);
    } catch (error) {
      captureException(error, "auth.forgot-password", { requestId });
      res.status(500).json({ error: "Failed to process request" });
    }
  });

  app.post("/api/auth/resend-verification", async (req: Request, res: Response) => {
    const requestId = (req as Request & { requestId?: string }).requestId;
    try {
      const userId = getSessionUserId(req);
      if (!userId) {
        return res.status(401).json({ error: "Authentication required" });
      }

      const user = await getUserById(userId);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      if (user.emailVerified === "true") {
        return res.json({ success: true, message: "Email already verified" });
      }

      const issued = await issueEmailVerification({
        userId: user.id,
        email: user.email,
        origin: getRequestOrigin(req),
        requestId,
      });

      res.json({
        success: true,
        delivery: issued.delivery,
        message: "Verification email queued",
        ...(issued.delivery === "admin-review" && process.env.NODE_ENV !== "production"
          ? { debug: { verificationUrl: issued.verificationUrl } }
          : {}),
      });
    } catch (error) {
      captureException(error, "auth.resend-verification", { requestId });
      res.status(500).json({ error: "Failed to resend verification email" });
    }
  });

  app.get(
    "/api/auth/password-reset-preview",
    async (req: Request, res: Response) => {
      try {
        const userRole = (req.session as any)?.userRole;
        if (!userRole || !hasPermission(userRole as any, "canManageUsers")) {
          return res.status(403).json({ error: "Insufficient permissions" });
        }

        const email =
          typeof req.query.email === "string"
            ? req.query.email.trim().toLowerCase()
            : "";
        if (!email) {
          return res.status(400).json({ error: "Email is required" });
        }

        const [user] = await db
          .select()
          .from(usersTable)
          .where(eq(usersTable.email, email))
          .limit(1);

        if (
          !user?.passwordResetToken ||
          !user.passwordResetExpiry ||
          user.passwordResetExpiry < new Date()
        ) {
          return res
            .status(404)
            .json({ error: "No active password reset request found" });
        }

        res.json({
          success: true,
          email,
          resetUrl: buildPasswordResetUrl(
            user.passwordResetToken,
            getRequestOrigin(req),
          ),
          expiresAt: user.passwordResetExpiry.toISOString(),
        });
      } catch (error) {
        captureException(error, "auth.password-reset-preview", {
          requestId: (req as Request & { requestId?: string }).requestId,
        });
        res.status(500).json({ error: "Failed to load reset preview" });
      }
    },
  );

  app.post("/api/auth/reset-password", async (req: Request, res: Response) => {
    try {
      const { token, password } = req.body;
      if (!token || !password) {
        return res
          .status(400)
          .json({ error: "Token and new password are required" });
      }

      if (!isStrongPassword(password)) {
        return res.status(400).json({ error: PASSWORD_RULES_MESSAGE });
      }

      const [user] = await db
        .select()
        .from(usersTable)
        .where(eq(usersTable.passwordResetToken, token))
        .limit(1);

      if (
        !user ||
        !user.passwordResetExpiry ||
        user.passwordResetExpiry < new Date()
      ) {
        return res
          .status(400)
          .json({ error: "Invalid or expired reset token" });
      }

      const hashedPassword = await hashPassword(password);
      await db
        .update(usersTable)
        .set({
          password: hashedPassword,
          passwordResetToken: null,
          passwordResetExpiry: null,
        })
        .where(eq(usersTable.id, user.id));

      res.json({ success: true, message: "Password updated successfully" });
    } catch (error) {
      captureException(error, "route.Reset-password");
      res.status(500).json({ error: "Failed to reset password" });
    }
  });

  app.get("/api/auth/verify-email", async (req: Request, res: Response) => {
    try {
      const { token } = req.query;
      if (!token || typeof token !== "string") {
        return res
          .status(400)
          .json({ error: "Verification token is required" });
      }

      const [user] = await db
        .select()
        .from(usersTable)
        .where(eq(usersTable.emailVerificationToken, token))
        .limit(1);

      if (
        !user ||
        !user.emailVerificationExpiry ||
        user.emailVerificationExpiry < new Date()
      ) {
        return res.status(400).json({ error: "Invalid verification token" });
      }

      await db
        .update(usersTable)
        .set({
          emailVerified: "true",
          emailVerificationToken: null,
          emailVerificationExpiry: null,
        })
        .where(eq(usersTable.id, user.id));

      res.json({ success: true, message: "Email verified successfully" });
    } catch (error) {
      captureException(error, "route.Email verification");
      res.status(500).json({ error: "Failed to verify email" });
    }
  });
}
