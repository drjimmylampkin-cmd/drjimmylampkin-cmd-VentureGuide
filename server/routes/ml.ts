import type { Express, Request, Response } from "express";
import { z } from "zod";
import { asyncHandler } from "../lib/async-handler";
import { sendOk } from "../lib/api-response";
import { validateBody } from "../middleware/validate";
import { requireAuth, requireOperationsAccess } from "../middleware/auth";
import { predictWithMlService } from "../services/ml-predictor-client";
import { resolveTenantContext } from "../middleware/tenant-context";
import { isFeatureEnabled } from "../env";

const mlPredictSchema = z.object({
  purpose: z.string().default("funding_readiness"),
  features: z.record(z.unknown()).default({}),
  shadow: z.boolean().default(true),
  requestId: z.string().optional(),
});

export function registerMlRoutes(app: Express): void {
  app.post(
    "/api/ml/predict",
    requireAuth,
    validateBody(mlPredictSchema),
    asyncHandler(async (req: Request, res: Response) => {
      const parsed = mlPredictSchema.parse(req.body);
      const productionMl = isFeatureEnabled("productionMl");
      const userId = req.session.userId;
      // Organization scope comes from verified membership; an unverified header
      // would let a caller attribute predictions to another tenant.
      const tenant = await resolveTenantContext(req);
      const organizationId = tenant.organizationId ?? undefined;
      const result = await predictWithMlService({
        purpose: parsed.purpose,
        features: parsed.features,
        shadow: productionMl ? parsed.shadow : true,
        request_id: parsed.requestId,
        subject_user_id: userId,
        organization_id: organizationId,
        context: {
          source: "ventureguide-api",
          productionMlEnabled: productionMl,
          requestId: (req as Request & { requestId?: string }).requestId,
        },
      });
      return sendOk(
        res,
        {
          ...result,
          policy: {
            advisoryOnly: true,
            underwritingProhibited: true,
            productionMlEnabled: productionMl,
          },
        },
        result.ok ? 200 : 202,
      );
    }),
  );

  app.get(
    "/api/admin/ml/health",
    requireOperationsAccess,
    asyncHandler(async (_req: Request, res: Response) => {
      const baseUrl = process.env.ML_SERVICE_URL;

      if (!baseUrl) {
        return sendOk(res, {
          configured: false,
          status: "disabled",
          productionMlEnabled: isFeatureEnabled("productionMl"),
        });
      }

      try {
        const response = await fetch(`${baseUrl.replace(/\/$/, "")}/ready`);
        const data = await response.json();

        return sendOk(res, {
          configured: true,
          status: response.ok ? "ok" : "degraded",
          productionMlEnabled: isFeatureEnabled("productionMl"),
          data,
        });
      } catch (error) {
        return sendOk(res, {
          configured: true,
          status: "unreachable",
          productionMlEnabled: isFeatureEnabled("productionMl"),
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }),
  );
}
