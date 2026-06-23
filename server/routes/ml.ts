import type { Express, Request, Response } from "express";
import { z } from "zod";
import { asyncHandler } from "../lib/async-handler";
import { sendOk } from "../lib/api-response";
import { validateBody } from "../middleware/validate";
import { requireAuth, requireAdminOrDeveloper } from "../middleware/auth";
import { predictWithMlService } from "../services/ml-predictor-client";

const mlPredictSchema = z.object({
  purpose: z.string().default("funding_readiness"),
  features: z.record(z.unknown()).default({}),
  shadow: z.boolean().default(true),
});

export function registerMlRoutes(app: Express): void {
  app.post(
    "/api/ml/predict",
    requireAuth,
    validateBody(mlPredictSchema),
    asyncHandler(async (req: Request, res: Response) => {
      const parsed = mlPredictSchema.parse(req.body);
      const result = await predictWithMlService(parsed);
      return sendOk(res, result, result.ok ? 200 : 202);
    }),
  );

  app.get(
    "/api/admin/ml/health",
    requireAdminOrDeveloper,
    asyncHandler(async (_req: Request, res: Response) => {
      const baseUrl = process.env.ML_SERVICE_URL;

      if (!baseUrl) {
        return sendOk(res, {
          configured: false,
          status: "disabled",
        });
      }

      try {
        const response = await fetch(`${baseUrl.replace(/\/$/, "")}/health`);
        const data = await response.json();

        return sendOk(res, {
          configured: true,
          status: response.ok ? "ok" : "degraded",
          data,
        });
      } catch (error) {
        return sendOk(res, {
          configured: true,
          status: "unreachable",
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }),
  );
}
