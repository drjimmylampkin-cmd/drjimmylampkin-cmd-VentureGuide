import type { Express, Request, Response } from "express";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "../db";
import { stateCompliance } from "@shared/schema";
import { asyncHandler } from "../lib/async-handler";
import { sendError, sendOk } from "../lib/api-response";
import { validateQuery } from "../middleware/validate";
import { buildStateComplianceRequirements } from "../engines/compliance/compliance-engine";

const querySchema = z.object({
  stateAbbr: z
    .string()
    .length(2)
    .transform((value) => value.toUpperCase()),
  entityType: z.string().min(2).max(80).default("LLC"),
});

type RequirementsQuery = z.infer<typeof querySchema>;

const DISCLAIMER =
  "Compliance information is operational guidance only and must be verified against official sources.";

export function registerComplianceRequirementRoutes(app: Express): void {
  app.get(
    "/api/compliance/requirements",
    validateQuery(querySchema),
    asyncHandler(async (req: Request, res: Response) => {
      const query = (req as Request & {
        validatedQuery?: RequirementsQuery;
      }).validatedQuery;
      if (!query) {
        sendError(res, 400, "VALIDATION_ERROR", "Query validation failed.");
        return;
      }

      const [state] = await db
        .select()
        .from(stateCompliance)
        .where(eq(stateCompliance.stateAbbr, query.stateAbbr))
        .limit(1);

      if (!state) {
        sendError(
          res,
          404,
          "NOT_FOUND",
          `No compliance profile found for ${query.stateAbbr}.`,
        );
        return;
      }

      const requirements = buildStateComplianceRequirements(
        state,
        query.entityType,
      );

      sendOk(res, {
        state,
        entityType: query.entityType,
        requirements,
        disclaimer: DISCLAIMER,
      });
    }),
  );
}
