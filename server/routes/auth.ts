import type { Express, Request, Response } from "express";
import { db } from "../db";
import { users as usersTable } from "@shared/schema";
import { authenticateUser, getUserById, createUser, getUserByEmail } from "../auth";
import { hasPermission } from "../roleConfig";
import { stripeService } from "../stripeService";
import { eq } from "drizzle-orm";

export function getSessionUserId(req: Request): string | null {
  return (req.session as any)?.userId || null;
}

export function registerAuthRoutes(app: Express): void {
  app.post("/api/auth/register", async (req: Request, res: Response) => {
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
          console.error("Session regeneration error:", err);
          return res.status(500).json({ error: "Registration failed" });
        }
        
        (req.session as any).userId = user.id;
        (req.session as any).userRole = user.role;
        
        req.session.save((err) => {
          if (err) {
            console.error("Session save error:", err);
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
        });
      });
    } catch (error: any) {
      if (error.code === '23505') {
        return res.status(400).json({ error: "Username or email already exists" });
      }
      console.error("Registration error:", error);
      res.status(500).json({ error: "Registration failed" });
    }
  });

  app.post("/api/auth/login", async (req: Request, res: Response) => {
    try {
      const { username, password } = req.body;
      
      if (!username || !password) {
        return res.status(400).json({ error: "Username and password are required" });
      }

      const user = await authenticateUser(username, password);
      
      if (!user) {
        return res.status(401).json({ error: "Invalid credentials" });
      }

      req.session.regenerate((err) => {
        if (err) {
          console.error("Session regeneration error:", err);
          return res.status(500).json({ error: "Authentication failed" });
        }
        
        (req.session as any).userId = user.id;
        (req.session as any).userRole = user.role;
        
        req.session.save((err) => {
          if (err) {
            console.error("Session save error:", err);
            return res.status(500).json({ error: "Authentication failed" });
          }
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
      console.error("Login error:", error);
      res.status(500).json({ error: "Authentication failed" });
    }
  });

  app.post("/api/auth/logout", (req: Request, res: Response) => {
    req.session.destroy((err) => {
      if (err) {
        console.error("Logout error:", err);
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
      console.error("Auth check error:", error);
      res.status(500).json({ error: "Failed to get user" });
    }
  });

  app.get("/api/users", async (req: Request, res: Response) => {
    try {
      const userRole = (req.session as any)?.userRole;
      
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
      console.error("Error fetching users:", error);
      res.status(500).json({ error: "Failed to fetch users" });
    }
  });

  app.get("/api/auth/pro-status", async (req: Request, res: Response) => {
    try {
      const userId = getSessionUserId(req);

      if (!userId) {
        return res.json({ isPro: false });
      }

      const user = await getUserById(userId);
      if (!user) {
        return res.json({ isPro: false });
      }

      try {
        const customer = await stripeService.getCustomerByEmail(user.email);
        if (customer) {
          const subscription = await stripeService.getActiveSubscriptionByCustomer(customer.id as string);
          if (subscription) {
            return res.json({ isPro: true });
          }
        }
      } catch (stripeError) {
        console.error("Stripe subscription check failed for pro-status:", stripeError);
      }

      return res.json({ isPro: false });
    } catch (error) {
      console.error("Error checking pro status:", error);
      res.json({ isPro: false });
    }
  });
}
