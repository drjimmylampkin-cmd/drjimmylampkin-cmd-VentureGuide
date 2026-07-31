import { captureException, captureMessage } from "../lib/observability";
import type { Express, Request, Response } from "express";
import OpenAI from "openai";
import { z } from "zod";
import { db } from "../db";
import { conversations, handoffRequests } from "@shared/schema";
import { and, eq } from "drizzle-orm";
import { conversationService, openai } from "../services/conversation.service";
import { getSessionUserId } from "./auth";
import { eventBus } from "../lib/event-bus";
import { moderateContent, sanitizeAIResponse } from "../lib/ai-moderation";
import { trackUsage } from "../lib/ai-cost-tracker";
import { getOpenAIApiKey, getOpenAIBaseUrl } from "../env";
import { getLLMStatus, streamLLMText } from "../llm/llm-gateway";
import type { LLMMessage } from "../llm/llm-types";
import { checkAiQuota } from "../services/ai/ai-quota.service";

// Re-export openai for tools.ts compatibility
export { openai };

const createConversationSchema = z.object({
  title: z.string().max(200).optional(),
  context: z.record(z.unknown()).optional(),
});

const sendMessageSchema = z.object({
  content: z.string().min(1).max(4000),
  context: z
    .object({
      page: z.string().optional(),
      wizardStep: z.number().optional(),
      timestamp: z.string().optional(),
    })
    .optional(),
});

let openaiClient: OpenAI | null = null;

function getOpenAIClient(): OpenAI | null {
  if (openaiClient) {
    return openaiClient;
  }

  const apiKey = getOpenAIApiKey();
  if (!apiKey) {
    return null;
  }

  openaiClient = new OpenAI({
    apiKey,
    baseURL: getOpenAIBaseUrl(),
  });

  return openaiClient;
}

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

export { getOpenAIClient };

async function requireConversationAccess(
  req: Request,
  res: Response,
  conversationId: number,
) {
  const userId = getSessionUserId(req);
  if (!userId) {
    res.status(401).json({ error: "Authentication required" });
    return null;
  }

  const [conversation] = await db
    .select()
    .from(conversations)
    .where(
      and(eq(conversations.id, conversationId), eq(conversations.userId, userId)),
    )
    .limit(1);

  if (!conversation) {
    res.status(404).json({ error: "Conversation not found" });
    return null;
  }

  return { conversation, userId };
}

export function registerConversationRoutes(app: Express): void {
  app.get("/api/conversations", async (req: Request, res: Response) => {
    const userId = getSessionUserId(req);
    if (!userId) {
      return res.status(401).json({ error: "Authentication required" });
    }
    try {
      const limit = Math.min(parseInt(String(req.query.limit ?? "50"), 10) || 50, 200);
      const offset = Math.max(parseInt(String(req.query.offset ?? "0"), 10) || 0, 0);
      const all = await conversationService.listAll(userId, { limit, offset });
      res.json(all);
    } catch (error) {
      captureException(error, "route.Error fetching conversations");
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
        return res
          .status(400)
          .json({ error: "Invalid request", details: parsed.error.issues });
      }
      const conversation = await conversationService.create(
        parsed.data,
        userId,
      );
      res.status(201).json(conversation);
    } catch (error) {
      captureException(error, "route.Error creating conversation");
      res.status(500).json({ error: "Failed to create conversation" });
    }
  });

  app.get(
    "/api/conversations/:id/messages",
    async (req: Request, res: Response) => {
      try {
        const conversationId = parseInt(req.params.id);
        if (isNaN(conversationId)) {
          return res.status(400).json({ error: "Invalid conversation ID" });
        }
        const access = await requireConversationAccess(req, res, conversationId);
        if (!access) return;
        const msgs = await conversationService.getMessages(conversationId);
        res.json(msgs);
      } catch (error) {
        captureException(error, "route.Error fetching messages");
        res.status(500).json({ error: "Failed to fetch messages" });
      }
    },
  );

  app.post(
    "/api/conversations/:id/messages",
    async (req: Request, res: Response) => {
      try {
        const conversationId = parseInt(req.params.id);
        if (isNaN(conversationId)) {
          return res.status(400).json({ error: "Invalid conversation ID" });
        }
        const access = await requireConversationAccess(req, res, conversationId);
        if (!access) return;

        const parsed = sendMessageSchema.safeParse(req.body);
        if (!parsed.success) {
          return res
            .status(400)
            .json({ error: "Invalid request", details: parsed.error.issues });
        }
        const { content, context } = parsed.data;

        const userMessage = await conversationService.saveUserMessage(
          conversationId,
          content,
          context as Record<string, unknown> | undefined,
        );

        const chatMessages =
          await conversationService.buildChatHistory(conversationId);

        if (context) {
          const contextInfo = `[User context: Currently on ${context.page ?? "unknown page"}${context.wizardStep ? `, wizard step ${context.wizardStep}` : ""}]`;
          chatMessages.push({ role: "system", content: contextInfo });
        }

        // IMPORTANT: validate the AI provider BEFORE switching to SSE.
        // Once SSE headers are sent, we cannot safely send a JSON error body
        // back to the client. The earlier version of this handler set the
        // event-stream headers first and then tried to return a 503 JSON
        // response, which produced a malformed HTTP response. Keep all
        // failure-mode responses above this line.
        if (!getLLMStatus().configured) {
          await conversationService.saveAssistantMessage(
            conversationId,
            "AI chat is currently unavailable because the AI provider is not configured.",
          );
          return res.status(503).json({
            ok: false,
            error: {
              code: "SERVICE_DEGRADED",
              message: "AI service unavailable",
              details:
                "OPENAI_API_KEY (or AI_INTEGRATIONS_OPENAI_API_KEY) is not configured.",
            },
            meta: {
              requestId: (req as Request & { requestId?: string }).requestId,
              timestamp: new Date().toISOString(),
              degraded: true,
              provenance: {
                aiMode: "disabled",
                purpose: "chat",
                generatedAt: new Date().toISOString(),
                confidence: "low",
                warnings: [
                  "OPENAI_API_KEY (or AI_INTEGRATIONS_OPENAI_API_KEY) is not configured.",
                ],
                citations: [],
              },
            },
          });
        }

        const quota = await checkAiQuota(access.userId);
        if (!quota.allowed) {
          return res.status(429).json({
            ok: false,
            error: {
              code: "RATE_LIMITED",
              message: quota.reason ?? "AI quota exceeded.",
            },
          });
        }

        res.setHeader("Content-Type", "text/event-stream");
        res.setHeader("Cache-Control", "no-cache");
        res.setHeader("Connection", "keep-alive");

        const outcome = await streamLLMText(
          {
            purpose: "chat",
            messages: chatMessages as LLMMessage[],
            maxTokens: 1024,
            userId: access.userId,
          },
          (delta) => {
            res.write(`data: ${JSON.stringify({ content: delta })}\n\n`);
          },
        );

        if (!outcome.streamed) {
          res.write(
            `data: ${JSON.stringify({
              done: true,
              userMessage,
              error:
                outcome.failureCode === "quota_exceeded"
                  ? "AI quota exceeded."
                  : "Failed to get response",
              provenance: outcome.provenance,
            })}\n\n`,
          );
          res.end();
          return;
        }

        const fullResponse = outcome.text;
        const moderation = moderateContent(fullResponse);
        const sanitized = sanitizeAIResponse(fullResponse);

        if (!moderation.safe) {
          captureMessage("warn", "ai.moderation.blocked", `Blocked AI response in conversation ${conversationId}`);
          const safeMessage = "I'm sorry, I can't provide that information. Let me help you with your business formation questions instead.";
          await conversationService.saveAssistantMessage(conversationId, safeMessage);
          res.write(`data: ${JSON.stringify({ done: true, userMessage, moderated: true })}\n\n`);
          res.end();
          return;
        }

        await conversationService.saveAssistantMessage(
          conversationId,
          sanitized,
        );

        trackUsage(
          outcome.provenance.model ?? getLLMStatus().model,
          outcome.usage?.inputTokens ?? 0,
          outcome.usage?.outputTokens ?? Math.ceil(sanitized.length / 4),
        );

        res.write(
          `data: ${JSON.stringify({
            done: true,
            userMessage,
            provenance: outcome.provenance,
          })}\n\n`,
        );
        res.end();
      } catch (error) {
        captureException(error, "route.Error sending message");
        if (res.headersSent) {
          res.write(
            `data: ${JSON.stringify({ error: "Failed to get response" })}\n\n`,
          );
          res.end();
        } else {
          res.status(500).json({ error: "Failed to send message" });
        }
      }
    },
  );

  app.post(
    "/api/conversations/:id/handoff",
    async (req: Request, res: Response) => {
      try {
        const conversationId = parseInt(req.params.id);
        if (isNaN(conversationId)) {
          return res.status(400).json({ error: "Invalid conversation ID" });
        }

        const access = await requireConversationAccess(req, res, conversationId);
        if (!access) return;

        await db
          .update(conversations)
          .set({ status: "handoff_requested" })
          .where(eq(conversations.id, conversationId));

        const [handoff] = await db
          .insert(handoffRequests)
          .values({
            conversationId,
            userId: access.userId,
            reason:
              typeof req.body?.reason === "string"
                ? req.body.reason.slice(0, 1000)
                : null,
          })
          .returning();

        await conversationService.saveAssistantMessage(
          conversationId,
          "User requested to speak with a human agent. A team member will review this conversation and follow up shortly.",
        );

        eventBus.emit("handoff.requested", {
          conversationId,
          userId: access.userId,
        });

        res.json({
          success: true,
          handoffId: handoff.id,
          message:
            "Your request has been submitted. Our team will review your conversation and reach out soon.",
        });
      } catch (error) {
        captureException(error, "route.Error requesting handoff");
        res.status(500).json({ error: "Failed to request human assistance" });
      }
    },
  );
}
