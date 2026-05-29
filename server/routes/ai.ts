import type { Express, Request, Response } from "express";
import { getLLMStatus } from "../llm/llm-gateway";
import { sendOk } from "../lib/api-response";

export function registerAiRoutes(app: Express): void {
  app.get("/api/ai/status", (_req: Request, res: Response) => {
    const status = getLLMStatus();
    sendOk(res, {
      ...status,
      capabilities: {
        chat: status.configured,
        tutor: status.configured,
        documents: status.configured,
        naming: status.configured,
        refreshAgents: status.configured,
      },
    });
  });
}
