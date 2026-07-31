import type { Express, NextFunction, Request, Response } from "express";
import {
  aiAgentNameSchema,
  aiAgentPipelineSchema,
  aiAgentRunSchema,
  type AiAgentName,
} from "@shared/ai-contracts";
import { agentRegistry, listAgents } from "../agents/agent-registry";
import { asyncHandler } from "../lib/async-handler";
import { sendError, sendOk } from "../lib/api-response";
import { validateBody } from "../middleware/validate";
import { requireAdminOrDeveloper, requireAuth } from "../middleware/auth";
import { recordAiRun } from "../services/ai-run.service";
import { getSessionUserId } from "./auth";

function adminGuard(req: Request, res: Response, next: NextFunction): void {
  void requireAdminOrDeveloper(req, res, next);
}

function authGuard(req: Request, res: Response, next: NextFunction): void {
  void requireAuth(req, res, next);
}

async function runAgentAndRecord(
  agentName: AiAgentName,
  req: Request,
  res: Response,
): Promise<void> {
  const userId = getSessionUserId(req);
  if (!userId) {
    sendError(res, 401, "UNAUTHORIZED", "Authentication required.");
    return;
  }
  const agent = agentRegistry[agentName];
  const result = await agent.run({ ...req.body.input, userId });

  await recordAiRun({
    userId,
    request: {
      purpose: "agent_orchestration",
      messages: [
        {
          role: "user",
          content: JSON.stringify({
            agent: agentName,
            input: req.body.input,
          }),
        },
      ],
    },
    result: {
      text: result.success ? "ok" : "",
      provenance: {
        aiMode: result.success ? "live" : "degraded",
        purpose: "agent_orchestration",
        generatedAt: new Date().toISOString(),
        latencyMs: result.durationMs,
        confidence: "low",
        warnings: result.warnings,
        citations: [],
      },
    },
    metadata: {
      agent: agentName,
      agentSuccess: result.success,
      agentDurationMs: result.durationMs,
    },
    error: result.error,
  });

  sendOk(res, result, result.success ? 200 : 500);
}

export function registerAiAgentRoutes(app: Express): void {
  app.get("/api/ai/agents", (_req: Request, res: Response) => {
    sendOk(res, listAgents());
  });

  app.post(
    "/api/ai/agents/naming/run",
    authGuard,
    validateBody(aiAgentRunSchema),
    asyncHandler(async (req: Request, res: Response) => {
      await runAgentAndRecord("naming", req, res);
    }),
  );

  app.post(
    "/api/ai/agents/tutor/run",
    authGuard,
    validateBody(aiAgentRunSchema),
    asyncHandler(async (req: Request, res: Response) => {
      await runAgentAndRecord("tutor", req, res);
    }),
  );

  app.post(
    "/api/ai/agents/funding_refresh/run",
    adminGuard,
    validateBody(aiAgentRunSchema),
    asyncHandler(async (req: Request, res: Response) => {
      await runAgentAndRecord("funding_refresh", req, res);
    }),
  );

  app.post(
    "/api/ai/agents/resources_refresh/run",
    adminGuard,
    validateBody(aiAgentRunSchema),
    asyncHandler(async (req: Request, res: Response) => {
      await runAgentAndRecord("resources_refresh", req, res);
    }),
  );

  app.post(
    "/api/ai/agents/pipeline",
    adminGuard,
    validateBody(aiAgentPipelineSchema),
    asyncHandler(async (req: Request, res: Response) => {
      const userId = getSessionUserId(req);
      if (!userId) {
        sendError(res, 401, "UNAUTHORIZED", "Authentication required.");
        return;
      }
      const results = [];
      for (const agentName of req.body.agents as AiAgentName[]) {
        const agent = agentRegistry[agentName];
        if (!agent) {
          results.push({
            success: false,
            agent: agentName,
            error: "Unknown agent",
            durationMs: 0,
            warnings: [],
          });
          if (req.body.stopOnError) break;
          continue;
        }
        const result = await agent.run({
          ...(req.body.inputs[agentName] ?? {}),
          userId,
        });
        results.push(result);
        if (!result.success && req.body.stopOnError) break;
      }
      sendOk(res, { results });
    }),
  );
}

export { aiAgentNameSchema };
