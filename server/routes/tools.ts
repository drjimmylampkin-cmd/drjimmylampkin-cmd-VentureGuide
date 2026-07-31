import { captureException, captureMessage } from "../lib/observability";
import type { Express, Request, Response } from "express";
import { getSessionUserId } from "./auth";
import { getUserById } from "../auth";
import { isProRole } from "../roleConfig";
import {
  generateBusinessNames,
  nameGeneratorInputSchema,
  NameGeneratorError,
} from "../engines/naming/name-generator-engine";
import {
  currentUsagePeriod,
  getMonthlyToolUsage,
  getToolUsageIdentity,
  incrementMonthlyToolUsage,
} from "../services/tool-usage.service";

const FREE_NAME_LIMIT = 5;
const NAME_GENERATOR_TOOL = "name-generator";

export function registerToolRoutes(app: Express): void {
  app.get("/api/tools/usage", async (req: Request, res: Response) => {
    try {
      const userId = getSessionUserId(req);
      const identity = getToolUsageIdentity(req, userId);
      const { count } = await getMonthlyToolUsage({
        tool: NAME_GENERATOR_TOOL,
        ...identity,
      });
      res.json({
        data: {
          tool: NAME_GENERATOR_TOOL,
          period: currentUsagePeriod(),
          count,
          limit: FREE_NAME_LIMIT,
        },
      });
    } catch (error) {
      captureException(error, "route.tools.usage");
      res.status(500).json({ error: "Failed to fetch tool usage" });
    }
  });

  app.post("/api/tools/name-generator", async (req: Request, res: Response) => {
    try {
      const parsed = nameGeneratorInputSchema.safeParse(req.body);
      if (!parsed.success) {
        return res
          .status(400)
          .json({ error: "Invalid request", details: parsed.error.issues });
      }

      const userId = getSessionUserId(req);
      const user = userId ? await getUserById(userId) : null;
      const isPro = user ? isProRole(user.role) : false;
      const identity = getToolUsageIdentity(req, userId);

      const current = await getMonthlyToolUsage({
        tool: NAME_GENERATOR_TOOL,
        ...identity,
      });
      if (!isPro && current.count >= FREE_NAME_LIMIT) {
        return res.status(429).json({
          error: "Free monthly name generation limit reached.",
          limit: FREE_NAME_LIMIT,
          used: current.count,
          upgradeRequired: true,
        });
      }

      let result;
      try {
        result = await generateBusinessNames({
          data: parsed.data,
          isPro,
          userId: userId ?? undefined,
        });
      } catch (engineError) {
        if (engineError instanceof NameGeneratorError) {
          captureMessage(
            "error",
            "route.tools.name-generator",
            engineError.message,
          );
          return res
            .status(engineError.status)
            .json({ error: engineError.message });
        }
        throw engineError;
      }

      if (result.provenance.aiMode !== "live") {
        return res.status(503).json({
          error: "AI service unavailable",
          details: result.provenance.warnings.join("; "),
          provenance: result.provenance,
        });
      }

      const updated = await incrementMonthlyToolUsage({
        tool: NAME_GENERATOR_TOOL,
        ...identity,
      });

      res.json({
        data: result.suggestions,
        provenance: result.provenance,
        warnings: result.warnings,
        usage: {
          count: updated.count,
          limit: isPro ? null : FREE_NAME_LIMIT,
          period: updated.period,
        },
      });
    } catch (error: unknown) {
      captureException(error, "route.tools.name-generator");
      res.status(500).json({
        error: "Failed to generate business names. Please try again.",
      });
    }
  });
}
