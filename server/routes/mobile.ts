import type { Express, Request, Response } from "express";
import { authenticateUser, getUserById } from "../auth";
import { captureException } from "../lib/observability";

function publicUser(user: Awaited<ReturnType<typeof authenticateUser>>) {
  if (!user) return null;
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    role: user.role,
    subscriptionStatus: user.subscriptionStatus,
    emailVerified: user.emailVerified,
  };
}

export function registerMobileRoutes(app: Express): void {
  app.post("/api/mobile/auth/login", async (req: Request, res: Response) => {
    try {
      const { username, password } = req.body;
      if (!username || !password) {
        return res.status(400).json({ error: "Username and password are required" });
      }

      const user = await authenticateUser(String(username), String(password));
      if (!user) {
        return res.status(401).json({ error: "Invalid credentials" });
      }

      return req.session.regenerate((regenerateErr) => {
        if (regenerateErr) {
          captureException(regenerateErr, "mobile.auth.session-regeneration");
          return res.status(500).json({ error: "Authentication failed" });
        }

        req.session.userId = user.id;
        req.session.userRole = user.role;
        req.session.save((saveErr) => {
          if (saveErr) {
            captureException(saveErr, "mobile.auth.session-save");
            return res.status(500).json({ error: "Authentication failed" });
          }
          return res.json({ success: true, user: publicUser(user) });
        });
      });
    } catch (error) {
      captureException(error, "mobile.auth.login");
      res.status(500).json({ error: "Authentication failed" });
    }
  });

  app.post("/api/mobile/auth/logout", (req: Request, res: Response) => {
    req.session.destroy((err) => {
      if (err) {
        captureException(err, "mobile.auth.logout");
        return res.status(500).json({ error: "Logout failed" });
      }
      res.clearCookie("vg.sid");
      res.json({ success: true });
    });
  });

  app.get("/api/mobile/me", async (req: Request, res: Response) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      const user = await getUserById(req.session.userId);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }
      res.json({ user: publicUser(user) });
    } catch (error) {
      captureException(error, "mobile.auth.me");
      res.status(500).json({ error: "Failed to load user" });
    }
  });
}
