import type { Express, Request, Response } from "express";
import { z } from "zod";
import { toolService } from "../services/tool.service";
import { structuredLog } from "../index";
import { nameGeneratorLimiter } from "../routes";

const nameGeneratorSchema = z.object({
  industry: z.string().min(1, "Industry is required"),
  keywords: z.string().optional(),
  state: z.string().optional(),
  entityType: z.enum(["LLC", "Corporation", "Both"]).optional(),
});

export function registerToolRoutes(app: Express): void {
  app.post("/api/tools/name-generator", nameGeneratorLimiter, async (req: Request, res: Response) => {
    try {
      const parsed = nameGeneratorSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid request", details: parsed.error.issues });
      }
      const names = await toolService.generateBusinessNames(parsed.data);
      res.json({ data: names });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Unknown error";
      if (message.includes("AI returned")) {
        return res.status(502).json({ error: `${message}. Please try again.` });
      }
      structuredLog({ level: "error", source: "tools", message: "Error generating business names", error: message });
      res.status(500).json({ error: "Failed to generate business names. Please try again." });
    }
  });
}

