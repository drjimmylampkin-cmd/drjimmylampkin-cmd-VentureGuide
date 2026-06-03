import type { Express, Request, Response } from "express";
import { asyncHandler } from "../lib/async-handler";
import { sendError, sendOk } from "../lib/api-response";
import { requireAuth } from "../middleware/auth";
import { LicenseDiscoveryInputSchema } from "../engines/licenses/license-types";
import { discoverLicenseRequirements } from "../engines/licenses/license-discovery-engine";

export function registerLicenseRoutes(app: Express): void {
  app.post(
    "/api/licenses/discover",
    requireAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const parsed = LicenseDiscoveryInputSchema.safeParse(req.body);
      if (!parsed.success) {
        sendError(
          res,
          400,
          "VALIDATION_ERROR",
          "Invalid license discovery request.",
          parsed.error.flatten(),
        );
        return;
      }

      const result = discoverLicenseRequirements(parsed.data);
      sendOk(res, result, 200, { warnings: result.warnings });
    }),
  );
}
