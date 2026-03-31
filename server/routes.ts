import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import rateLimit from "express-rate-limit";
import OpenAI from "openai";
import { z } from "zod";
import { db } from "./db";
import { conversations, messages, users, fundingOptions, resources, stateCompliance, documentTemplates, partners, partnerClicks, emailLeads } from "@shared/schema";
import { eq, and, desc, sql } from "drizzle-orm";
import { runFundingAgent, seedFundingOptions } from "./fundingAgent";
import { runResourceAgent, seedResources } from "./resourceAgent";
import { runComplianceAgent, seedStateCompliance } from "./complianceAgent";
import { generateDocument, seedDocumentTemplates } from "./documentGenerator";
import { stripeService } from "./stripeService";
import { getStripePublishableKey } from "./stripeClient";
import { authenticateUser, getUserById, createUser, getUserByEmail } from "./auth";
import { hasPermission } from "./roleConfig";
import { users as usersTable } from "@shared/schema";

function getSessionUserId(req: Request): string | null {
  return req.session?.userId || null;
}


const createConversationSchema = z.object({
  title: z.string().max(200).optional(),
  context: z.record(z.unknown()).optional(),
});

const sendMessageSchema = z.object({
  content: z.string().min(1).max(4000),
  context: z.object({
    page: z.string().optional(),
    wizardStep: z.number().optional(),
    timestamp: z.string().optional(),
  }).optional(),
});

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many requests, please try again later." }
});

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

const SYSTEM_PROMPT = `You are VentureGuide Assistant, a helpful AI that guides entrepreneurs through business formation. You help with:

1. **Business Formation** - Explain the 8-step formation process:
   - Business Name selection (use low-risk, generic names with suffixes like Management, Consulting, Holdings)
   - Name search (USPTO trademark + state database)
   - State selection (home state is easiest, WY/DE/NV for holding companies)
   - Business address (no PO boxes, no residential - use virtual office or registered agent)
   - NAICS code selection
   - Professional email setup
   - 411 directory listing
   - Bank account opening

2. **Holding Companies** - Wyoming, Delaware, and Nevada offer strong asset protection

3. **Resources** - Point users to IRS forms (SS-4, W-9), SBA resources, SCORE templates

4. **Funding** - Mercury, Relay, Bluevine for banking; Ramp, Brex for credit; SBA/Kiva for loans

Be concise, friendly, and practical. If asked about legal/tax advice, remind users to consult professionals.
If the user needs human help or you can't answer, offer to connect them with a live agent.

Use quick reply suggestions when helpful by including them in your response as: [QUICK_REPLIES: option1 | option2 | option3]`;

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  app.use("/api", apiLimiter);

  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({
      status: "ok",
      timestamp: new Date().toISOString(),
      uptime: process.uptime()
    });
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

      req.session.regenerate((regenErr) => {
        if (regenErr) {
          console.error("Session regeneration error:", regenErr);
          return res.status(500).json({ error: "Authentication failed" });
        }

        req.session.userId = user.id;
        req.session.userRole = user.role;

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

  app.post("/api/auth/register", async (req: Request, res: Response) => {
    try {
      const { username, email, password } = req.body;

      if (!username || !email || !password) {
        return res.status(400).json({ error: "Username, email, and password are required" });
      }

      const normalizedUsername = username.toLowerCase();
      const normalizedEmail = email.toLowerCase();

      if (normalizedUsername.length < 3 || normalizedUsername.length > 50) {
        return res.status(400).json({ error: "Username must be between 3 and 50 characters" });
      }

      if (!/^[a-zA-Z0-9_]+$/.test(normalizedUsername)) {
        return res.status(400).json({ error: "Username can only contain letters, numbers, and underscores" });
      }

      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(normalizedEmail)) {
        return res.status(400).json({ error: "Please enter a valid email address" });
      }

      if (password.length < 8) {
        return res.status(400).json({ error: "Password must be at least 8 characters" });
      }

      if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
        return res.status(400).json({ error: "Password must contain at least one uppercase letter, one lowercase letter, and one number" });
      }

      const existingEmail = await getUserByEmail(normalizedEmail);
      if (existingEmail) {
        return res.status(409).json({ error: "An account with this email already exists" });
      }

      const [existingUsername] = await db.select()
        .from(usersTable)
        .where(eq(usersTable.username, normalizedUsername))
        .limit(1);
      if (existingUsername) {
        return res.status(409).json({ error: "This username is already taken" });
      }

      const user = await createUser(normalizedUsername, normalizedEmail, password);

      req.session.regenerate((regenErr) => {
        if (regenErr) {
          console.error("Session regeneration error:", regenErr);
          return res.status(500).json({ error: "Registration succeeded but session creation failed" });
        }

        req.session.userId = user.id;
        req.session.userRole = user.role;

        req.session.save((err) => {
          if (err) {
            console.error("Session save error:", err);
            return res.status(500).json({ error: "Registration succeeded but session creation failed" });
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
      console.error("Registration error:", error);
      if (error?.code === "23505") {
        return res.status(409).json({ error: "Username or email already exists" });
      }
      res.status(500).json({ error: "Registration failed" });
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
        return res.status(401).json({ error: "Not authenticated" });
      }

      res.json({ user });
    } catch (error) {
      console.error("Auth check error:", error);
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
        id: users.id,
        username: users.username,
        email: users.email,
        role: users.role,
        createdAt: users.createdAt,
      }).from(users);

      res.json({ users: allUsers });
    } catch (error) {
      console.error("Error fetching users:", error);
      res.status(500).json({ error: "Failed to fetch users" });
    }
  });

  app.get("/api/conversations", async (_req: Request, res: Response) => {
    try {
      const allConversations = await db.select().from(conversations).orderBy(desc(conversations.createdAt));
      res.json(allConversations);
    } catch (error) {
      console.error("Error fetching conversations:", error);
      res.status(500).json({ error: "Failed to fetch conversations" });
    }
  });

  app.post("/api/conversations", async (req: Request, res: Response) => {
    try {
      const parsed = createConversationSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid request", details: parsed.error.issues });
      }
      const { title, context } = parsed.data;
      const [conversation] = await db.insert(conversations).values({ 
        title: title || "New Chat",
        context: context || null
      }).returning();
      res.status(201).json(conversation);
    } catch (error) {
      console.error("Error creating conversation:", error);
      res.status(500).json({ error: "Failed to create conversation" });
    }
  });

  app.get("/api/conversations/:id/messages", async (req: Request, res: Response) => {
    try {
      const conversationId = parseInt(req.params.id);
      const allMessages = await db.select().from(messages)
        .where(eq(messages.conversationId, conversationId))
        .orderBy(messages.createdAt);
      res.json(allMessages);
    } catch (error) {
      console.error("Error fetching messages:", error);
      res.status(500).json({ error: "Failed to fetch messages" });
    }
  });

  app.post("/api/conversations/:id/messages", async (req: Request, res: Response) => {
    try {
      const conversationId = parseInt(req.params.id);
      if (isNaN(conversationId)) {
        return res.status(400).json({ error: "Invalid conversation ID" });
      }
      
      const parsed = sendMessageSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid request", details: parsed.error.issues });
      }
      const { content, context } = parsed.data;

      const [userMessage] = await db.insert(messages).values({
        conversationId,
        role: "user",
        content,
        metadata: context ? { context } : null
      }).returning();

      const history = await db.select().from(messages)
        .where(eq(messages.conversationId, conversationId))
        .orderBy(messages.createdAt);

      const chatMessages: OpenAI.ChatCompletionMessageParam[] = [
        { role: "system", content: SYSTEM_PROMPT },
        ...history.map((m) => ({
          role: m.role as "user" | "assistant",
          content: m.content,
        })),
      ];

      if (context) {
        const contextInfo = `[User context: Currently on ${context.page || "unknown page"}${context.wizardStep ? `, wizard step ${context.wizardStep}` : ""}]`;
        chatMessages.push({ role: "system", content: contextInfo });
      }

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");

      const stream = await openai.chat.completions.create({
        model: "gpt-4.1",
        messages: chatMessages,
        stream: true,
        max_tokens: 1024,
      });

      let fullResponse = "";

      for await (const chunk of stream) {
        const delta = chunk.choices[0]?.delta?.content || "";
        if (delta) {
          fullResponse += delta;
          res.write(`data: ${JSON.stringify({ content: delta })}\n\n`);
        }
      }

      await db.insert(messages).values({
        conversationId,
        role: "assistant",
        content: fullResponse
      });

      res.write(`data: ${JSON.stringify({ done: true, userMessage })}\n\n`);
      res.end();
    } catch (error) {
      console.error("Error sending message:", error);
      if (res.headersSent) {
        res.write(`data: ${JSON.stringify({ error: "Failed to get response" })}\n\n`);
        res.end();
      } else {
        res.status(500).json({ error: "Failed to send message" });
      }
    }
  });

  app.post("/api/conversations/:id/handoff", async (req: Request, res: Response) => {
    try {
      const conversationId = parseInt(req.params.id);
      if (isNaN(conversationId)) {
        return res.status(400).json({ error: "Invalid conversation ID" });
      }

      const [existingConversation] = await db.select()
        .from(conversations)
        .where(eq(conversations.id, conversationId));
      
      if (!existingConversation) {
        return res.status(404).json({ error: "Conversation not found" });
      }
      
      await db.update(conversations)
        .set({ status: "handoff_requested" })
        .where(eq(conversations.id, conversationId));

      await db.insert(messages).values({
        conversationId,
        role: "system",
        content: "User requested to speak with a human agent. A team member will review this conversation and follow up shortly."
      });

      res.json({ 
        success: true, 
        message: "Your request has been submitted. Our team will review your conversation and reach out soon." 
      });
    } catch (error) {
      console.error("Error requesting handoff:", error);
      res.status(500).json({ error: "Failed to request human assistance" });
    }
  });

  app.get("/api/stripe/config", async (_req: Request, res: Response) => {
    try {
      const publishableKey = await getStripePublishableKey();
      res.json({ publishableKey });
    } catch (error) {
      console.error("Error getting Stripe config:", error);
      res.status(500).json({ error: "Failed to get Stripe configuration" });
    }
  });

  app.get("/api/products", async (_req: Request, res: Response) => {
    try {
      const rows = await stripeService.listProductsWithPrices();
      
      const productsMap = new Map<string, any>();
      for (const row of rows as any[]) {
        if (!productsMap.has(row.product_id)) {
          productsMap.set(row.product_id, {
            id: row.product_id,
            name: row.product_name,
            description: row.product_description,
            active: row.product_active,
            metadata: row.product_metadata,
            prices: []
          });
        }
        if (row.price_id) {
          productsMap.get(row.product_id).prices.push({
            id: row.price_id,
            unit_amount: row.unit_amount,
            currency: row.currency,
            recurring: row.recurring,
            active: row.price_active,
          });
        }
      }

      res.json({ data: Array.from(productsMap.values()) });
    } catch (error) {
      console.error("Error fetching products:", error);
      res.status(500).json({ error: "Failed to fetch products" });
    }
  });

  app.post("/api/checkout", async (req: Request, res: Response) => {
    try {
      const { priceId, email } = req.body;
      
      if (!priceId) {
        return res.status(400).json({ error: "Price ID is required" });
      }

      let customerId: string;
      
      if (email) {
        const existingCustomer = await stripeService.getCustomerByEmail(email);
        if (existingCustomer) {
          customerId = existingCustomer.id as string;
        } else {
          const newCustomer = await stripeService.createCustomer(email);
          customerId = newCustomer.id;
        }
      } else {
        const newCustomer = await stripeService.createCustomer('guest@ventureguide.com');
        customerId = newCustomer.id;
      }

      const baseUrl = `https://${process.env.REPLIT_DOMAINS?.split(',')[0] || req.get('host')}`;
      
      const session = await stripeService.createCheckoutSession(
        customerId,
        priceId,
        `${baseUrl}/pricing?success=true`,
        `${baseUrl}/pricing?canceled=true`
      );

      res.json({ url: session.url });
    } catch (error) {
      console.error("Error creating checkout session:", error);
      res.status(500).json({ error: "Failed to create checkout session" });
    }
  });

  app.post("/api/customer-portal", async (req: Request, res: Response) => {
    try {
      const { email } = req.body;
      
      if (!email) {
        return res.status(400).json({ error: "Email is required" });
      }

      const customer = await stripeService.getCustomerByEmail(email);
      if (!customer) {
        return res.status(404).json({ error: "Customer not found" });
      }

      const baseUrl = `https://${process.env.REPLIT_DOMAINS?.split(',')[0] || req.get('host')}`;
      
      const session = await stripeService.createCustomerPortalSession(
        customer.id as string,
        `${baseUrl}/pricing`
      );

      res.json({ url: session.url });
    } catch (error) {
      console.error("Error creating customer portal session:", error);
      res.status(500).json({ error: "Failed to create customer portal session" });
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

  app.get("/api/subscription/status", async (req: Request, res: Response) => {
    try {
      const email = req.query.email as string;
      
      if (!email) {
        return res.json({ hasActiveSubscription: false });
      }

      const customer = await stripeService.getCustomerByEmail(email);
      if (!customer) {
        return res.json({ hasActiveSubscription: false });
      }

      const subscription = await stripeService.getActiveSubscriptionByCustomer(customer.id as string);
      
      res.json({ 
        hasActiveSubscription: !!subscription,
        subscription: subscription || null
      });
    } catch (error) {
      console.error("Error checking subscription status:", error);
      res.status(500).json({ error: "Failed to check subscription status" });
    }
  });

  const emailLeadSchema = z.object({
    email: z.string().email("Invalid email address"),
    source: z.string().min(1, "Source is required"),
    context: z.record(z.unknown()).optional(),
  });

  app.post("/api/email-leads", async (req: Request, res: Response) => {
    try {
      const parsed = emailLeadSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid request", details: parsed.error.issues });
      }

      const { email, source, context } = parsed.data;

      const [lead] = await db.insert(emailLeads).values({
        email,
        source,
        context: context || null,
      }).returning();

      res.status(201).json({ success: true, id: lead.id });
    } catch (error) {
      console.error("Error capturing email lead:", error);
      res.status(500).json({ error: "Failed to capture email" });
    }
  });

  app.get("/api/admin/email-leads", async (req: Request, res: Response) => {
    try {
      const userRole = req.headers['x-user-role'] as string;

      if (!userRole || !hasPermission(userRole as any, 'canManageUsers')) {
        return res.status(403).json({ error: "Insufficient permissions" });
      }

      const source = req.query.source as string | undefined;
      const limit = Math.min(parseInt(req.query.limit as string) || 50, 200);
      const offset = parseInt(req.query.offset as string) || 0;

      let query = db.select().from(emailLeads).orderBy(desc(emailLeads.createdAt)).limit(limit).offset(offset);

      if (source) {
        query = db.select().from(emailLeads)
          .where(eq(emailLeads.source, source))
          .orderBy(desc(emailLeads.createdAt))
          .limit(limit)
          .offset(offset);
      }

      const leads = await query;

      let countQuery = db.select({ count: sql<number>`count(*)` }).from(emailLeads);
      if (source) {
        countQuery = db.select({ count: sql<number>`count(*)` }).from(emailLeads).where(eq(emailLeads.source, source));
      }
      const [countResult] = await countQuery;

      res.json({ data: leads, total: countResult.count });
    } catch (error) {
      console.error("Error fetching email leads:", error);
      res.status(500).json({ error: "Failed to fetch email leads" });
    }
  });

  seedFundingOptions().catch(err => console.error("Error seeding funding options:", err));
  seedResources().catch(err => console.error("Error seeding resources:", err));
  seedStateCompliance().catch(err => console.error("Error seeding state compliance:", err));
  seedDocumentTemplates().catch(err => console.error("Error seeding document templates:", err));
  seedPartners().catch(err => console.error("Error seeding partners:", err));

  app.get("/api/funding", async (_req: Request, res: Response) => {
    try {
      const options = await db.select().from(fundingOptions)
        .where(eq(fundingOptions.active, "true"))
        .orderBy(fundingOptions.category, fundingOptions.name);
      res.json({ data: options });
    } catch (error) {
      console.error("Error fetching funding options:", error);
      res.status(500).json({ error: "Failed to fetch funding options" });
    }
  });

  app.post("/api/agents/funding/refresh", async (req: Request, res: Response) => {
    try {
      const userId = getSessionUserId(req);

      if (!userId) {
        return res.status(401).json({ error: "Authentication required" });
      }

      const user = await getUserById(userId);
      if (!user) {
        return res.status(401).json({ error: "Invalid user" });
      }

      const role = user.role as "admin" | "developer" | "user";
      if (!hasPermission(role, 'canManageContent')) {
        return res.status(403).json({ error: "Insufficient permissions. Admin or developer role required." });
      }

      const result = await runFundingAgent();

      res.json({
        success: true,
        message: `Funding options refreshed. ${result.added} options added.`,
        added: result.added,
        errors: result.errors,
      });
    } catch (error) {
      console.error("Error running funding agent:", error);
      res.status(500).json({ error: "Failed to refresh funding options" });
    }
  });

  app.get("/api/resources", async (_req: Request, res: Response) => {
    try {
      const allResources = await db.select().from(resources)
        .where(eq(resources.active, "true"))
        .orderBy(resources.type, resources.title);
      res.json({ data: allResources });
    } catch (error) {
      console.error("Error fetching resources:", error);
      res.status(500).json({ error: "Failed to fetch resources" });
    }
  });

  app.post("/api/agents/resources/refresh", async (req: Request, res: Response) => {
    try {
      const userId = getSessionUserId(req);

      if (!userId) {
        return res.status(401).json({ error: "Authentication required" });
      }

      const user = await getUserById(userId);
      if (!user) {
        return res.status(401).json({ error: "Invalid user" });
      }

      const role = user.role as "admin" | "developer" | "user";
      if (!hasPermission(role, 'canManageContent')) {
        return res.status(403).json({ error: "Insufficient permissions. Admin or developer role required." });
      }

      const result = await runResourceAgent();

      res.json({
        success: true,
        message: `Resources refreshed. ${result.added} resources added.`,
        added: result.added,
        errors: result.errors,
      });
    } catch (error) {
      console.error("Error running resource agent:", error);
      res.status(500).json({ error: "Failed to refresh resources" });
    }
  });

  app.get("/api/compliance/states", async (_req: Request, res: Response) => {
    try {
      const states = await db.select().from(stateCompliance)
        .where(eq(stateCompliance.active, "true"))
        .orderBy(stateCompliance.stateName);
      res.json({ data: states });
    } catch (error) {
      console.error("Error fetching state compliance data:", error);
      res.status(500).json({ error: "Failed to fetch state compliance data" });
    }
  });

  app.get("/api/compliance/states/:abbr", async (req: Request, res: Response) => {
    try {
      const abbr = req.params.abbr.toUpperCase();
      const [state] = await db.select().from(stateCompliance)
        .where(and(eq(stateCompliance.stateAbbr, abbr), eq(stateCompliance.active, "true")))
        .limit(1);
      
      if (!state) {
        return res.status(404).json({ error: "State not found" });
      }
      
      res.json({ data: state });
    } catch (error) {
      console.error("Error fetching state data:", error);
      res.status(500).json({ error: "Failed to fetch state data" });
    }
  });

  app.post("/api/agents/compliance/refresh", async (req: Request, res: Response) => {
    try {
      const userId = getSessionUserId(req);

      if (!userId) {
        return res.status(401).json({ error: "Authentication required" });
      }

      const user = await getUserById(userId);
      if (!user) {
        return res.status(401).json({ error: "Invalid user" });
      }

      const role = user.role as "admin" | "developer" | "user";
      if (!hasPermission(role, 'canManageContent')) {
        return res.status(403).json({ error: "Insufficient permissions. Admin or developer role required." });
      }

      const result = await runComplianceAgent();

      res.json({
        success: true,
        message: `State compliance data refreshed. ${result.added} states updated.`,
        added: result.added,
        errors: result.errors,
      });
    } catch (error) {
      console.error("Error running compliance agent:", error);
      res.status(500).json({ error: "Failed to refresh state compliance data" });
    }
  });

  app.get("/api/documents/types", async (_req: Request, res: Response) => {
    try {
      const templates = await db.select({
        id: documentTemplates.id,
        slug: documentTemplates.slug,
        name: documentTemplates.name,
        description: documentTemplates.description,
        category: documentTemplates.category,
        proOnly: documentTemplates.proOnly,
        inputFields: documentTemplates.inputFields,
      }).from(documentTemplates)
        .where(eq(documentTemplates.active, "true"));
      res.json({ data: templates });
    } catch (error) {
      console.error("Error fetching document types:", error);
      res.status(500).json({ error: "Failed to fetch document types" });
    }
  });

  const generateDocSchema = z.object({
    templateSlug: z.string().min(1, "Template slug is required"),
    inputs: z.record(z.string()),
  });

  app.post("/api/documents/generate", async (req: Request, res: Response) => {
    try {
      const parsed = generateDocSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid request", details: parsed.error.issues });
      }

      const { templateSlug, inputs } = parsed.data;

      const [template] = await db.select().from(documentTemplates)
        .where(and(eq(documentTemplates.slug, templateSlug), eq(documentTemplates.active, "true")))
        .limit(1);

      if (!template) {
        return res.status(404).json({ error: "Document template not found" });
      }

      if (template.proOnly === "true") {
        let hasProAccess = false;
        const userId = getSessionUserId(req);

        if (userId) {
          const user = await getUserById(userId);
          if (user) {
            try {
              const customer = await stripeService.getCustomerByEmail(user.email);
              if (customer) {
                const subscription = await stripeService.getActiveSubscriptionByCustomer(customer.id as string);
                if (subscription) {
                  hasProAccess = true;
                }
              }
            } catch {
            }
          }
        }

        if (!hasProAccess) {
          return res.status(403).json({
            error: "Pro subscription required",
            message: "This document type is available to Pro subscribers only. Upgrade to access all document templates.",
            proRequired: true,
          });
        }
      }

      const result = await generateDocument({ templateSlug, inputs });

      const LEGAL_DISCLAIMER = "\n\n---\n\nDISCLAIMER: This document was generated by AI for informational purposes only and does not constitute legal advice. You should consult with a qualified attorney licensed in your jurisdiction before using this document for any legal or business purpose. The creators and providers of this tool make no warranties regarding the accuracy, completeness, or legal sufficiency of this document.";
      result.content = result.content + LEGAL_DISCLAIMER;

      res.json({ data: result });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Failed to generate document";
      const isValidation = message.startsWith("Missing required field:");
      console.error("Error generating document:", error);
      res.status(isValidation ? 400 : 500).json({ error: message });
    }
  });

  const nameGeneratorSchema = z.object({
    industry: z.string().min(1, "Industry is required"),
    keywords: z.string().optional(),
    state: z.string().optional(),
    entityType: z.enum(["LLC", "Corporation", "Both"]).optional(),
  });

  const NAME_GENERATOR_PROMPT = `You are a business naming expert for VentureGuide, a business formation platform. Generate business name suggestions that follow these strict rules:

NAMING RULES:
1. Names MUST be low-risk and generic — avoid anything suggesting regulated or high-risk industries (gambling, crypto, cannabis, firearms, adult content, etc.)
2. Names MUST end with one of these exact suffixes: Management, Consulting, Logistics, Enterprises, Solutions, Group, Partners, Holdings, LLC
3. Names should sound professional and trustworthy for banking, payment processing, and merchant account approval
4. Names should be easy to spell, pronounce, and remember
5. Do NOT use names that are too similar to famous brands or trademarked terms
6. Names should be broad enough to not limit future business pivots

For each name, provide:
- The full business name (including suffix)
- A risk rating: "low" (generic, safe for banking) or "medium" (slightly more specific but still acceptable)
- A brief explanation (1 sentence) of why this name works

Return EXACTLY a JSON array with 8 name suggestions. Each object must have these exact fields:
- "name": string (the full business name)
- "risk": "low" or "medium"
- "explanation": string (why this name is a good choice)

Return ONLY the JSON array, no markdown, no extra text.`;

  app.post("/api/tools/name-generator", async (req: Request, res: Response) => {
    try {
      const parsed = nameGeneratorSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid request", details: parsed.error.issues });
      }

      const { industry, keywords, state, entityType } = parsed.data;

      let userPrompt = `Generate 8 business name suggestions for someone in the ${industry} industry.`;
      if (keywords) userPrompt += ` They want to incorporate these keywords or themes: ${keywords}.`;
      if (state) userPrompt += ` The business will be registered in ${state}.`;
      if (entityType && entityType !== "Both") userPrompt += ` The entity type will be ${entityType}.`;

      const completion = await openai.chat.completions.create({
        model: "gpt-4.1",
        messages: [
          { role: "system", content: NAME_GENERATOR_PROMPT },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.8,
        max_tokens: 1500,
      });

      const raw = completion.choices[0]?.message?.content?.trim() || "[]";
      const cleaned = raw.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();

      let jsonData: unknown;
      try {
        jsonData = JSON.parse(cleaned);
      } catch {
        console.error("AI returned non-JSON output:", cleaned.slice(0, 200));
        return res.status(502).json({ error: "AI returned an unexpected format. Please try again." });
      }

      const nameSchema = z.array(z.object({
        name: z.string().min(1),
        risk: z.enum(["low", "medium"]),
        explanation: z.string().min(1),
      })).min(5);

      const parsed2 = nameSchema.safeParse(jsonData);
      if (!parsed2.success) {
        console.error("AI output validation failed:", parsed2.error);
        return res.status(502).json({ error: "AI returned invalid name suggestions. Please try again." });
      }

      const ALLOWED_SUFFIXES = ["Management", "Consulting", "Logistics", "Enterprises", "Solutions", "Group", "Partners", "Holdings", "LLC"];
      const HIGH_RISK_TERMS = ["cannabis", "crypto", "gambling", "firearms", "adult", "cbd", "thc", "bitcoin", "casino", "dispensary"];

      const filtered = parsed2.data.filter((s) => {
        const lower = s.name.toLowerCase();
        if (HIGH_RISK_TERMS.some((t) => lower.includes(t))) return false;
        return ALLOWED_SUFFIXES.some((suf) => s.name.endsWith(` ${suf}`));
      });

      if (filtered.length < 5) {
        return res.status(502).json({ error: "AI returned too few valid name suggestions. Please try again." });
      }

      const names = filtered.slice(0, 10);

      res.json({ data: names });
    } catch (error) {
      console.error("Error generating business names:", error);
      res.status(500).json({ error: "Failed to generate business names. Please try again." });
    }
  });

  app.get("/api/partners", async (req: Request, res: Response) => {
    try {
      const category = req.query.category as string | undefined;
      const wizardStep = req.query.wizardStep ? parseInt(req.query.wizardStep as string) : undefined;

      let allPartners = await db.select().from(partners)
        .where(eq(partners.active, "true"))
        .orderBy(partners.category, partners.name);

      if (category) {
        allPartners = allPartners.filter(p => p.category === category);
      }
      if (wizardStep) {
        allPartners = allPartners.filter(p => p.wizardSteps && p.wizardSteps.includes(wizardStep));
      }

      res.json({ data: allPartners });
    } catch (error) {
      console.error("Error fetching partners:", error);
      res.status(500).json({ error: "Failed to fetch partners" });
    }
  });

  app.get("/api/partners/:id/redirect", async (req: Request, res: Response) => {
    try {
      const partnerId = parseInt(req.params.id);
      if (isNaN(partnerId)) {
        return res.status(400).json({ error: "Invalid partner ID" });
      }

      const [partner] = await db.select().from(partners)
        .where(and(eq(partners.id, partnerId), eq(partners.active, "true")))
        .limit(1);

      if (!partner) {
        return res.status(404).json({ error: "Partner not found" });
      }

      const referrer = (req.query.ref as string) || req.headers.referer || null;

      await db.insert(partnerClicks).values({
        partnerId: partner.id,
        referrerPage: referrer,
      });

      res.redirect(302, partner.affiliateUrl);
    } catch (error) {
      console.error("Error tracking partner click:", error);
      res.status(500).json({ error: "Failed to redirect" });
    }
  });

  return httpServer;
}

async function seedPartners() {
  const existing = await db.select({ id: partners.id }).from(partners).limit(1);
  if (existing.length > 0) return;

  const partnerData = [
    {
      name: "Northwest Registered Agent",
      category: "Registered Agent",
      description: "Professional registered agent service in all 50 states. Includes a free year of registered agent service with LLC formation.",
      affiliateUrl: "https://www.northwestregisteredagent.com",
      regularUrl: "https://www.northwestregisteredagent.com",
      commissionType: "referral",
      recommended: "true",
      recommendedReason: "Consistently top-rated for privacy, included free year with formation, and excellent customer support.",
      wizardSteps: [4],
      features: ["Free registered agent for 1 year with formation", "Privacy protection included", "Same-day document scanning", "All 50 states available"],
      active: "true",
    },
    {
      name: "Bizee (formerly Incfile)",
      category: "Registered Agent",
      description: "Affordable business formation and registered agent services. Free basic LLC formation (pay only state fees).",
      affiliateUrl: "https://www.bizee.com",
      regularUrl: "https://www.bizee.com",
      commissionType: "referral",
      recommended: "false",
      wizardSteps: [4],
      features: ["Free basic LLC formation", "Registered agent from $119/year", "Operating agreement included", "EIN filing assistance"],
      active: "true",
    },
    {
      name: "Mercury",
      category: "Banking",
      description: "Modern business banking built for startups and e-commerce. No monthly fees, no minimum balances.",
      affiliateUrl: "https://mercury.com",
      regularUrl: "https://mercury.com",
      commissionType: "referral",
      recommended: "true",
      recommendedReason: "Best online business bank for startups with no fees, fast account opening, and excellent integrations.",
      wizardSteps: [8],
      features: ["No monthly fees or minimums", "FDIC insured up to $5M", "Free domestic wires", "API and integrations"],
      active: "true",
    },
    {
      name: "Relay",
      category: "Banking",
      description: "No-fee business banking with smart budgeting tools. Create up to 20 checking accounts for free.",
      affiliateUrl: "https://relayfi.com",
      regularUrl: "https://relayfi.com",
      commissionType: "referral",
      recommended: "true",
      recommendedReason: "Great for profit-first budgeting with multiple free checking accounts and no hidden fees.",
      wizardSteps: [8],
      features: ["No monthly fees", "Up to 20 checking accounts", "Profit-first budgeting", "Automatic savings rules"],
      active: "true",
    },
    {
      name: "Bluevine",
      category: "Banking",
      description: "Business checking that earns interest. High-yield business checking account with no monthly fees.",
      affiliateUrl: "https://www.bluevine.com",
      regularUrl: "https://www.bluevine.com",
      commissionType: "referral",
      recommended: "false",
      wizardSteps: [8],
      features: ["2.0% APY on balances up to $250K", "No monthly fees", "No minimum balance", "Free standard checkbooks"],
      active: "true",
    },
    {
      name: "Ramp",
      category: "Business Credit",
      description: "Corporate cards with built-in spend management. Save an average of 5% on expenses with automated controls.",
      affiliateUrl: "https://ramp.com",
      regularUrl: "https://ramp.com",
      commissionType: "referral",
      recommended: "true",
      recommendedReason: "Best corporate card for new businesses with unlimited 1.5% cashback and automated expense management.",
      wizardSteps: [],
      features: ["Unlimited 1.5% cashback", "Automated expense management", "No personal guarantee needed", "Real-time spend controls"],
      active: "true",
    },
    {
      name: "Brex",
      category: "Business Credit",
      description: "All-in-one financial stack for growing businesses. Corporate cards, expense management, and bill pay.",
      affiliateUrl: "https://www.brex.com",
      regularUrl: "https://www.brex.com",
      commissionType: "referral",
      recommended: "false",
      wizardSteps: [],
      features: ["No personal guarantee", "Integrated expense management", "Global card support", "Automated receipt matching"],
      active: "true",
    },
    {
      name: "Next Insurance",
      category: "Insurance",
      description: "Affordable business insurance tailored for small businesses. Get a quote in minutes, coverage in seconds.",
      affiliateUrl: "https://www.nextinsurance.com",
      regularUrl: "https://www.nextinsurance.com",
      commissionType: "referral",
      recommended: "true",
      recommendedReason: "Most affordable and easiest business insurance for new LLCs with instant certificates of insurance.",
      wizardSteps: [],
      features: ["General liability from $25/month", "Instant certificates of insurance", "Tailored by industry", "No brokers needed"],
      active: "true",
    },
    {
      name: "Hiscox",
      category: "Insurance",
      description: "Small business insurance from a trusted provider. General liability, professional liability, and more.",
      affiliateUrl: "https://www.hiscox.com",
      regularUrl: "https://www.hiscox.com",
      commissionType: "referral",
      recommended: "false",
      wizardSteps: [],
      features: ["Professional liability coverage", "General liability coverage", "A+ rated insurer", "Customizable policies"],
      active: "true",
    },
    {
      name: "Wave",
      category: "Accounting",
      description: "Free accounting and invoicing software for small businesses. No subscription required for core features.",
      affiliateUrl: "https://www.waveapps.com",
      regularUrl: "https://www.waveapps.com",
      commissionType: "referral",
      recommended: "true",
      recommendedReason: "Best free accounting solution for new businesses — no subscription needed for invoicing and accounting.",
      wizardSteps: [],
      features: ["Free invoicing", "Free accounting", "Receipt scanning", "Financial reporting"],
      active: "true",
    },
    {
      name: "QuickBooks",
      category: "Accounting",
      description: "Industry-leading accounting software for small businesses. Comprehensive bookkeeping, invoicing, and tax prep.",
      affiliateUrl: "https://quickbooks.intuit.com",
      regularUrl: "https://quickbooks.intuit.com",
      commissionType: "referral",
      recommended: "false",
      wizardSteps: [],
      features: ["Automated bookkeeping", "Tax deduction tracking", "Invoicing and payments", "Payroll add-on available"],
      active: "true",
    },
    {
      name: "SBA Microloans",
      category: "Funding",
      description: "Small Business Administration microloan program. Loans up to $50,000 for startups and small businesses.",
      affiliateUrl: "https://www.sba.gov/funding-programs/loans/microloans",
      regularUrl: "https://www.sba.gov/funding-programs/loans/microloans",
      commissionType: "none",
      recommended: "true",
      recommendedReason: "Government-backed microloans with favorable terms specifically designed for new businesses.",
      wizardSteps: [],
      features: ["Loans up to $50,000", "Lower interest rates", "Technical assistance included", "For startups and small businesses"],
      active: "true",
    },
    {
      name: "Kiva",
      category: "Funding",
      description: "0% interest crowdfunded loans for entrepreneurs. Build credit and fund your business with community support.",
      affiliateUrl: "https://www.kiva.org/borrow",
      regularUrl: "https://www.kiva.org/borrow",
      commissionType: "none",
      recommended: "false",
      wizardSteps: [],
      features: ["0% interest loans", "Up to $15,000", "No credit score minimum", "Community-funded"],
      active: "true",
    },
  ];

  await db.insert(partners).values(partnerData);
  console.log(`Seeded ${partnerData.length} partner records`);
}
