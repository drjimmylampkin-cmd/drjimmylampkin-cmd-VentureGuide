import type { Express, Request, Response } from "express";
import { db } from "../db";
import { users as usersTable, auditLogs } from "@shared/schema";
import { authenticateUser, getUserById, createUser, getUserByEmail } from "../auth";
import { hasPermission } from "../roleConfig";
import { eq } from "drizzle-orm";
import { eventBus } from "../lib/event-bus";
import { sendPasswordResetEmail, sendVerificationEmail } from "../lib/email";
import bcrypt from "bcryptjs";
import { randomBytes } from "crypto";
import { structuredLog } from "../index";
import {
  loginLimiter,
  registerLimiter,
  forgotPasswordLimiter,
  verifyEmailLimiter,
} from "../routes";
import { AUTH_CONFIG } from "../config/constants";
import { trackActivation } from "../services/activation.service";

export function getSessionUserId(req: Request): string | null {
  return req.session?.userId ?? null;
}

export function registerAuthRoutes(app: Express): void {
  app.post("/api/auth/register", registerLimiter, async (req: Request, res: Response) => {
    try {
      let { username, email, password } = req.body;

      if (!username || !email || !password) {
        return res.status(400).json({ error: "Username, email, and password are required" });
      }

      // Normalization
      username = username.toLowerCase();
      email = email.toLowerCase();

      // Validation
      if (username.length < 3 || username.length > 50) {
        return res.status(400).json({ error: "Username must be between 3 and 50 characters" });
      }

      if (!/^[a-zA-Z0-9_]+$/.test(username)) {
        return res.status(400).json({ error: "Username can only contain letters, numbers, and underscores" });
      }

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ error: "Invalid email format" });
      }

      if (password.length < 8 || !/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
        return res.status(400).json({ error: "Password must be at least 8 characters long and contain at least one uppercase letter, one lowercase letter, and one number" });
      }

      // Check for existing user
      const existingEmail = await getUserByEmail(email);
      if (existingEmail) {
        return res.status(400).json({ error: "Email already in use" });
      }

      const existingUsername = await db.select().from(usersTable).where(eq(usersTable.username, username)).limit(1);
      if (existingUsername.length > 0) {
        return res.status(400).json({ error: "Username already taken" });
      }

      const user = await createUser(username, email, password);

      req.session.regenerate((err) => {
        if (err) {
          structuredLog({ level: "error", source: "auth", message: "Session regeneration error on register", error: String(err) });
          return res.status(500).json({ error: "Registration failed" });
        }

        req.session.userId = user.id;
        req.session.userRole = user.role;

        req.session.save((saveErr) => {
          if (saveErr) {
            structuredLog({ level: "error", source: "auth", message: "Session save error on register", error: String(saveErr) });
            return res.status(500).json({ error: "Registration failed" });
          }
          res.status(201).json({
            success: true,
            user: {
              id: user.id,
              username: user.username,
              email: user.email,
              role: user.role,
            },
          });
          trackActivation(user.id, "registered").catch(() => {});
          eventBus.emit("user.registered", { userId: user.id, email: user.email, role: user.role });
          // Fire-and-forget: send email verification (non-blocking)
          if (user.emailVerificationToken) {
            sendVerificationEmail(user.email, user.emailVerificationToken).catch((e) => {
              structuredLog({ level: "warn", source: "auth", message: "Verification email not sent", error: e instanceof Error ? e.message : String(e) });
            });
          }
        });
      });
    } catch (error: any) {
      if (error.code === '23505') {
        return res.status(400).json({ error: "Username or email already exists" });
      }
      structuredLog({ level: "error", source: "auth", message: "Registration error", error: error instanceof Error ? error.message : String(error) });
      res.status(500).json({ error: "Registration failed" });
    }
  });

  app.post("/api/auth/login", loginLimiter, async (req: Request, res: Response) => {
    try {
      const { username, password } = req.body;
      
      if (!username || !password) {
        return res.status(400).json({ error: "Username and password are required" });
      }

      const user = await authenticateUser(username, password);
      
      if (!user) {
        return res.status(401).json({ error: "Invalid credentials" });
      }

      // If MFA is enabled, start a pending session instead of fully authenticating
      if (user.mfaEnabled) {
        req.session.regenerate((err) => {
          if (err) {
            structuredLog({ level: "error", source: "auth", message: "Session regeneration error on MFA pre-auth", error: String(err) });
            return res.status(500).json({ error: "Authentication failed" });
          }
          req.session.mfaPending = true;
          req.session.mfaPendingUserId = user.id;
          req.session.save((saveErr) => {
            if (saveErr) {
              structuredLog({ level: "error", source: "auth", message: "Session save error on MFA pre-auth", error: String(saveErr) });
              return res.status(500).json({ error: "Authentication failed" });
            }
            return res.status(200).json({ mfaRequired: true });
          });
        });
        return;
      }

      req.session.regenerate((err) => {
        if (err) {
          structuredLog({ level: "error", source: "auth", message: "Session regeneration error on login", error: String(err) });
          return res.status(500).json({ error: "Authentication failed" });
        }
        
        req.session.userId = user.id;
        req.session.userRole = user.role;
        
        req.session.save((saveErr) => {
          if (saveErr) {
            structuredLog({ level: "error", source: "auth", message: "Session save error on login", error: String(saveErr) });
            return res.status(500).json({ error: "Authentication failed" });
          }
          trackActivation(user.id, "login").catch(() => {});
          res.json({ 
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
      structuredLog({ level: "error", source: "auth", message: "Login error", error: error instanceof Error ? error.message : String(error) });
      res.status(500).json({ error: "Authentication failed" });
    }
  });

  app.post("/api/auth/logout", (req: Request, res: Response) => {
    req.session.destroy((err) => {
      if (err) {
        structuredLog({ level: "error", source: "auth", message: "Logout error", error: String(err) });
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
      structuredLog({ level: "error", source: "auth", message: "Auth check error", error: error instanceof Error ? error.message : String(error) });
      res.status(500).json({ error: "Failed to get user" });
    }
  });

  app.get("/api/users", async (req: Request, res: Response) => {
    try {
      const userRole = req.session?.userRole;
      
      if (!userRole || !hasPermission(userRole as any, 'canManageUsers')) {
        return res.status(403).json({ error: "Insufficient permissions" });
      }

      const allUsers = await db.select({
        id: usersTable.id,
        username: usersTable.username,
        email: usersTable.email,
        role: usersTable.role,
        createdAt: usersTable.createdAt,
      }).from(usersTable);

      res.json({ users: allUsers });
    } catch (error) {
      structuredLog({ level: "error", source: "auth", message: "Error fetching users", error: error instanceof Error ? error.message : String(error) });
      res.status(500).json({ error: "Failed to fetch users" });
    }
  });

  app.post("/api/auth/forgot-password", forgotPasswordLimiter, async (req: Request, res: Response) => {
    try {
      const { email } = req.body;
      if (!email) {
        return res.status(400).json({ error: "Email is required" });
      }

      const user = await getUserByEmail(email.toLowerCase());
      // Always respond with success to prevent email enumeration
      if (!user) {
        return res.json({ success: true, message: "If that email exists, a reset link has been sent." });
      }

      const token = randomBytes(32).toString("hex");
      const expiry = new Date(Date.now() + AUTH_CONFIG.PASSWORD_RESET_EXPIRY_MS);

      await db.update(usersTable)
        .set({ passwordResetToken: token, passwordResetExpiry: expiry })
        .where(eq(usersTable.id, user.id));

      eventBus.emit("user.passwordResetRequested", { userId: user.id, email: user.email });
      // Fire-and-forget: send reset email (non-blocking; never log the token)
      sendPasswordResetEmail(user.email, token).catch((e) => {
        structuredLog({ level: "warn", source: "auth", message: "Password reset email not sent", error: e instanceof Error ? e.message : String(e) });
      });

      res.json({ success: true, message: "If that email exists, a reset link has been sent." });
    } catch (error) {
      structuredLog({ level: "error", source: "auth", message: "Forgot-password error", error: error instanceof Error ? error.message : String(error) });
      res.status(500).json({ error: "Failed to process request" });
    }
  });

  app.post("/api/auth/reset-password", async (req: Request, res: Response) => {
    try {
      const { token, password } = req.body;
      if (!token || !password) {
        return res.status(400).json({ error: "Token and new password are required" });
      }

      if (password.length < 8 || !/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
        return res.status(400).json({ error: "Password must be at least 8 characters and contain uppercase, lowercase, and a number" });
      }

      const [user] = await db.select().from(usersTable)
        .where(eq(usersTable.passwordResetToken, token))
        .limit(1);

      if (!user || !user.passwordResetExpiry || user.passwordResetExpiry < new Date()) {
        return res.status(400).json({ error: "Invalid or expired reset token" });
      }

      const hashedPassword = await bcrypt.hash(password, AUTH_CONFIG.BCRYPT_ROUNDS);
      await db.update(usersTable)
        .set({ password: hashedPassword, passwordResetToken: null, passwordResetExpiry: null })
        .where(eq(usersTable.id, user.id));

      // Audit log for password reset
      await db.insert(auditLogs).values({
        userId: user.id,
        action: "password_reset",
        resourceType: "user",
        resourceId: user.id,
        details: { email: user.email },
        ipAddress: req.ip ?? null,
        userAgent: req.headers["user-agent"] ?? null,
      }).catch((e) => {
        structuredLog({ level: "warn", source: "auth", message: "Failed to write audit log", error: String(e) });
      });

      structuredLog({ level: "info", source: "auth", message: "Password reset successful", userId: user.id });
      res.json({ success: true, message: "Password updated successfully" });
    } catch (error) {
      structuredLog({ level: "error", source: "auth", message: "Reset-password error", error: error instanceof Error ? error.message : String(error) });
      res.status(500).json({ error: "Failed to reset password" });
    }
  });

  app.get("/api/auth/verify-email", verifyEmailLimiter, async (req: Request, res: Response) => {
    try {
      const { token } = req.query;
      if (!token || typeof token !== "string") {
        return res.status(400).json({ error: "Verification token is required" });
      }

      const [user] = await db.select().from(usersTable)
        .where(eq(usersTable.emailVerificationToken, token))
        .limit(1);

      if (!user) {
        return res.status(400).json({ error: "Invalid verification token" });
      }

      // Check token expiry (H4)
      if (user.emailVerificationExpiry && user.emailVerificationExpiry < new Date()) {
        return res.status(400).json({ error: "Verification link has expired. Please request a new one." });
      }

      await db.update(usersTable)
        .set({ emailVerified: true, emailVerificationToken: null, emailVerificationExpiry: null })
        .where(eq(usersTable.id, user.id));

      structuredLog({ level: "info", source: "auth", message: "Email verified", userId: user.id });
      res.json({ success: true, message: "Email verified successfully" });
    } catch (error) {
      structuredLog({ level: "error", source: "auth", message: "Email verification error", error: error instanceof Error ? error.message : String(error) });
      res.status(500).json({ error: "Failed to verify email" });
    }
  });

}
