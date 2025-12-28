import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import rateLimit from "express-rate-limit";
import OpenAI from "openai";
import { z } from "zod";
import { db } from "./db";
import { conversations, messages } from "@shared/schema";
import { eq, desc } from "drizzle-orm";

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

  return httpServer;
}
