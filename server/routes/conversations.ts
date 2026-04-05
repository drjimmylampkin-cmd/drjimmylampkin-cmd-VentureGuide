import type { Express, Request, Response } from "express";
import { z } from "zod";
import { db } from "../db";
import { conversations } from "@shared/schema";
import { eq, sql, count } from "drizzle-orm";
import { conversationService, openai } from "../services/conversation.service";
import { getSessionUserId } from "./auth";
import { structuredLog } from "../index";
import { conversationMessageLimiter } from "../routes";
import { trackActivation } from "../services/activation.service";
import { PAGINATION_CONFIG } from "../config/constants";

// Re-export openai for tools.ts compatibility
export { openai };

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

export function registerConversationRoutes(app: Express): void {
  app.get("/api/conversations", async (req: Request, res: Response) => {
    const userId = getSessionUserId(req);
    if (!userId) {
      return res.status(401).json({ error: "Authentication required" });
    }
    try {
      const limit = Math.max(PAGINATION_CONFIG.MIN_LIMIT, Math.min(parseInt(req.query.limit as string) || PAGINATION_CONFIG.DEFAULT_LIMIT, PAGINATION_CONFIG.MAX_LIMIT));
      const offset = Math.max(PAGINATION_CONFIG.MIN_OFFSET, parseInt(req.query.offset as string) || 0);

      const all = await conversationService.listAll(userId, limit, offset);

      const [countResult] = await db
        .select({ count: sql<number>`count(*)` })
        .from(conversations)
        .where(eq(conversations.userId, userId));

      res.json({ data: all, total: Number(countResult.count) });
    } catch (error) {
      structuredLog({ level: "error", source: "conversations", message: "Error fetching conversations", error: String(error) });
      res.status(500).json({ error: "Failed to fetch conversations" });
    }
  });

  app.post("/api/conversations", async (req: Request, res: Response) => {
    const userId = getSessionUserId(req);
    if (!userId) {
      return res.status(401).json({ error: "Authentication required" });
    }
    try {
      const parsed = createConversationSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid request", details: parsed.error.issues });
      }
      const conversation = await conversationService.create(parsed.data, userId);
      res.status(201).json(conversation);

      // Activation tracking — first conversation
      const [{ convTotal }] = await db.select({ convTotal: count() }).from(conversations).where(eq(conversations.userId, userId));
      if (Number(convTotal) === 1) {
        trackActivation(userId, "first_conversation").catch(() => {});
      }
    } catch (error) {
      structuredLog({ level: "error", source: "conversations", message: "Error creating conversation", error: String(error) });
      res.status(500).json({ error: "Failed to create conversation" });
    }
  });

  app.get("/api/conversations/:id/messages", async (req: Request, res: Response) => {
    const userId = getSessionUserId(req);
    if (!userId) {
      return res.status(401).json({ error: "Authentication required" });
    }
    try {
      const conversationId = parseInt(req.params.id);
      if (isNaN(conversationId)) {
        return res.status(400).json({ error: "Invalid conversation ID" });
      }
      // Verify ownership (M1)
      const [conv] = await db.select().from(conversations)
        .where(eq(conversations.id, conversationId))
        .limit(1);
      if (!conv || conv.userId !== userId) {
        return res.status(404).json({ error: "Conversation not found" });
      }
      const limit = Math.max(PAGINATION_CONFIG.MIN_LIMIT, Math.min(parseInt(req.query.limit as string) || 100, PAGINATION_CONFIG.MAX_LIMIT));
      const offset = Math.max(PAGINATION_CONFIG.MIN_OFFSET, parseInt(req.query.offset as string) || 0);
      const msgs = await conversationService.getMessages(conversationId, limit, offset);
      res.json({ data: msgs });
    } catch (error) {
      structuredLog({ level: "error", source: "conversations", message: "Error fetching messages", error: String(error) });
      res.status(500).json({ error: "Failed to fetch messages" });
    }
  });

  app.post("/api/conversations/:id/messages", conversationMessageLimiter, async (req: Request, res: Response) => {
    const userId = getSessionUserId(req);
    if (!userId) {
      return res.status(401).json({ error: "Authentication required" });
    }
    try {
      const conversationId = parseInt(req.params.id);
      if (isNaN(conversationId)) {
        return res.status(400).json({ error: "Invalid conversation ID" });
      }

      // Verify ownership (M1)
      const [conv] = await db.select().from(conversations)
        .where(eq(conversations.id, conversationId))
        .limit(1);
      if (!conv || conv.userId !== userId) {
        return res.status(404).json({ error: "Conversation not found" });
      }

      const parsed = sendMessageSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid request", details: parsed.error.issues });
      }
      const { content, context } = parsed.data;

      const userMessage = await conversationService.saveUserMessage(conversationId, content, context as Record<string, unknown> | undefined);

      const chatMessages = await conversationService.buildChatHistory(conversationId);

      if (context) {
        const contextInfo = `[User context: Currently on ${context.page ?? "unknown page"}${context.wizardStep ? `, wizard step ${context.wizardStep}` : ""}]`;
        chatMessages.push({ role: "system", content: contextInfo });
      }

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");

      const stream = await conversationService.streamCompletion(chatMessages);

      let fullResponse = "";

      for await (const chunk of stream) {
        const delta = chunk.choices[0]?.delta?.content ?? "";
        if (delta) {
          fullResponse += delta;
          res.write(`data: ${JSON.stringify({ content: delta })}\n\n`);
        }
      }

      await conversationService.saveAssistantMessage(conversationId, fullResponse);

      res.write(`data: ${JSON.stringify({ done: true, userMessage })}\n\n`);
      res.end();
    } catch (error) {
      structuredLog({ level: "error", source: "conversations", message: "Error sending message", error: String(error) });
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

      const [existing] = await db
        .select()
        .from(conversations)
        .where(eq(conversations.id, conversationId));

      if (!existing) {
        return res.status(404).json({ error: "Conversation not found" });
      }

      await db
        .update(conversations)
        .set({ status: "handoff_requested" })
        .where(eq(conversations.id, conversationId));

      await conversationService.saveAssistantMessage(
        conversationId,
        "User requested to speak with a human agent. A team member will review this conversation and follow up shortly.",
      );

      res.json({
        success: true,
        message: "Your request has been submitted. Our team will review your conversation and reach out soon.",
      });
    } catch (error) {
      structuredLog({ level: "error", source: "conversations", message: "Error requesting handoff", error: String(error) });
      res.status(500).json({ error: "Failed to request human assistance" });
    }
  });
}
