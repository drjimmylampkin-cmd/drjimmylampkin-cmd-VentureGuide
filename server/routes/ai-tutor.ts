import type { Express, Request, Response } from "express";
import { and, eq } from "drizzle-orm";
import { db } from "../db";
import { aiTutorMessages, aiTutorSessions } from "@shared/schema";
import {
  aiTutorMessageSchema,
  aiTutorSessionCreateSchema,
} from "@shared/ai-contracts";
import { asyncHandler } from "../lib/async-handler";
import { sendError, sendOk } from "../lib/api-response";
import { validateBody } from "../middleware/validate";
import { requireAuth } from "../middleware/auth";
import { getSessionUserId } from "./auth";
import {
  buildTutorOpening,
  generateTutorReply,
} from "../engines/tutor/tutor-engine";
import { recordAiRun } from "../services/ai-run.service";

export function registerAiTutorRoutes(app: Express): void {
  app.post(
    "/api/ai/tutor/sessions",
    requireAuth,
    validateBody(aiTutorSessionCreateSchema),
    asyncHandler(async (req: Request, res: Response) => {
      const userId = getSessionUserId(req);
      if (!userId) {
        sendError(res, 401, "UNAUTHORIZED", "Authentication required.");
        return;
      }

      const opening = buildTutorOpening(req.body);

      const [session] = await db
        .insert(aiTutorSessions)
        .values({
          userId,
          topic: opening.topic,
          skillLevel: opening.skillLevel,
          goal: opening.goal,
          progress: {
            lessons: opening.lessons.map((lesson) => ({
              id: lesson.id,
              completed: false,
            })),
          },
        })
        .returning();

      const [message] = await db
        .insert(aiTutorMessages)
        .values({
          sessionId: session.id,
          role: "assistant",
          content: opening.openingMessage,
          metadata: { type: "opening", lessons: opening.lessons },
        })
        .returning();

      sendOk(res, { session, openingMessage: message }, 201);
    }),
  );

  app.get(
    "/api/ai/tutor/sessions/:id",
    requireAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const userId = getSessionUserId(req);
      if (!userId) {
        sendError(res, 401, "UNAUTHORIZED", "Authentication required.");
        return;
      }

      const [session] = await db
        .select()
        .from(aiTutorSessions)
        .where(
          and(
            eq(aiTutorSessions.id, req.params.id),
            eq(aiTutorSessions.userId, userId),
          ),
        )
        .limit(1);

      if (!session) {
        sendError(res, 404, "NOT_FOUND", "Tutor session not found.");
        return;
      }

      const messages = await db
        .select()
        .from(aiTutorMessages)
        .where(eq(aiTutorMessages.sessionId, session.id))
        .orderBy(aiTutorMessages.createdAt);

      sendOk(res, { session, messages });
    }),
  );

  app.post(
    "/api/ai/tutor/sessions/:id/messages",
    requireAuth,
    validateBody(aiTutorMessageSchema),
    asyncHandler(async (req: Request, res: Response) => {
      const userId = getSessionUserId(req);
      if (!userId) {
        sendError(res, 401, "UNAUTHORIZED", "Authentication required.");
        return;
      }

      const [session] = await db
        .select()
        .from(aiTutorSessions)
        .where(
          and(
            eq(aiTutorSessions.id, req.params.id),
            eq(aiTutorSessions.userId, userId),
          ),
        )
        .limit(1);

      if (!session) {
        sendError(res, 404, "NOT_FOUND", "Tutor session not found.");
        return;
      }

      const priorMessages = await db
        .select()
        .from(aiTutorMessages)
        .where(eq(aiTutorMessages.sessionId, session.id))
        .orderBy(aiTutorMessages.createdAt);

      const [userMessage] = await db
        .insert(aiTutorMessages)
        .values({
          sessionId: session.id,
          role: "user",
          content: req.body.message,
          metadata: {},
        })
        .returning();

      const result = await generateTutorReply({
        userId,
        topic: session.topic,
        skillLevel: session.skillLevel,
        goal: session.goal,
        history: priorMessages.map((message) => ({
          role: message.role as "user" | "assistant",
          content: message.content,
        })),
        userMessage: req.body.message,
      });

      await recordAiRun({
        userId,
        request: {
          purpose: "tutor",
          messages: [{ role: "user", content: req.body.message }],
        },
        result,
        metadata: { sessionId: session.id, topic: session.topic },
      });

      const [assistantMessage] = await db
        .insert(aiTutorMessages)
        .values({
          sessionId: session.id,
          role: "assistant",
          content:
            result.text ||
            "AI Tutor is currently unavailable. Please try again once the AI provider is configured.",
          metadata: { provenance: result.provenance },
        })
        .returning();

      sendOk(
        res,
        { userMessage, assistantMessage, provenance: result.provenance },
        result.provenance.aiMode === "live" ? 200 : 503,
        {
          degraded: result.provenance.aiMode !== "live",
          provenance: result.provenance as unknown as Record<string, unknown>,
          warnings: result.provenance.warnings,
        },
      );
    }),
  );
}
