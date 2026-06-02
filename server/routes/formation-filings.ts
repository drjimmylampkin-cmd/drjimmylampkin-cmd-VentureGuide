import type { Express, Request, Response } from "express";
import { and, desc, eq } from "drizzle-orm";
import { db } from "../db";
import { formationFilings, formationLaunchPackages } from "@shared/schema";
import { asyncHandler } from "../lib/async-handler";
import { sendError, sendOk } from "../lib/api-response";
import { requireAuth } from "../middleware/auth";
import { getSessionUserId } from "./auth";
import { captureException } from "../lib/observability";
import { FormationFilingRequestSchema } from "../integrations/formation/types";
import {
  getFormationProviderForState,
  listFormationProviders,
} from "../integrations/formation/state-provider-registry";

function parseId(value: string): number | null {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export function registerFormationFilingRoutes(app: Express): void {
  app.get(
    "/api/formation/providers",
    requireAuth,
    asyncHandler(async (_req: Request, res: Response) => {
      sendOk(res, { providers: listFormationProviders() });
    }),
  );

  app.get(
    "/api/formation/filings",
    requireAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const userId = getSessionUserId(req);
      if (!userId) {
        sendError(res, 401, "UNAUTHORIZED", "Authentication required.");
        return;
      }

      const rows = await db
        .select()
        .from(formationFilings)
        .where(eq(formationFilings.userId, userId))
        .orderBy(desc(formationFilings.createdAt))
        .limit(100);

      sendOk(res, { items: rows });
    }),
  );

  app.get(
    "/api/formation/filings/:id",
    requireAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const userId = getSessionUserId(req);
      if (!userId) {
        sendError(res, 401, "UNAUTHORIZED", "Authentication required.");
        return;
      }

      const id = parseId(req.params.id);
      if (id === null) {
        sendError(res, 400, "BAD_REQUEST", "Invalid filing id.");
        return;
      }

      const [row] = await db
        .select()
        .from(formationFilings)
        .where(
          and(
            eq(formationFilings.id, id),
            eq(formationFilings.userId, userId),
          ),
        )
        .limit(1);

      if (!row) {
        sendError(res, 404, "NOT_FOUND", "Formation filing not found.");
        return;
      }

      sendOk(res, { filing: row });
    }),
  );

  app.post(
    "/api/formation/filings",
    requireAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const userId = getSessionUserId(req);
      if (!userId) {
        sendError(res, 401, "UNAUTHORIZED", "Authentication required.");
        return;
      }

      const parsed = FormationFilingRequestSchema.safeParse({
        ...req.body,
        userId,
      });

      if (!parsed.success) {
        sendError(
          res,
          400,
          "VALIDATION_ERROR",
          "Invalid formation filing request.",
          parsed.error.flatten(),
        );
        return;
      }

      const filingRequest = parsed.data;

      const [pkg] = await db
        .select()
        .from(formationLaunchPackages)
        .where(
          and(
            eq(formationLaunchPackages.id, filingRequest.packageId),
            eq(formationLaunchPackages.userId, userId),
          ),
        )
        .limit(1);

      if (!pkg) {
        sendError(res, 404, "NOT_FOUND", "Formation package not found.");
        return;
      }

      const provider = getFormationProviderForState(filingRequest.stateAbbr);

      let result;
      try {
        result = await provider.submit(filingRequest);
      } catch (error) {
        captureException(error, "route.formation.filings.submit");
        sendError(
          res,
          502,
          "SERVICE_DEGRADED",
          "Filing provider rejected the submission.",
          error instanceof Error ? error.message : undefined,
        );
        return;
      }

      const now = new Date();
      const isSubmitted =
        result.status === "submitted" ||
        result.status === "accepted" ||
        result.status === "requires_manual_review";
      const isCompleted =
        result.status === "accepted" || result.status === "rejected";

      try {
        const [filing] = await db
          .insert(formationFilings)
          .values({
            userId,
            packageId: filingRequest.packageId,
            provider: result.provider,
            stateAbbr: filingRequest.stateAbbr,
            entityType: filingRequest.entityType,
            legalName: filingRequest.legalName,
            status: result.status,
            externalFilingId: result.externalFilingId ?? null,
            confirmationNumber: result.confirmationNumber ?? null,
            receiptUrl: result.receiptUrl ?? null,
            requestPayload: filingRequest as unknown as Record<string, unknown>,
            providerResponse: result.rawResponse ?? {},
            error: result.status === "failed" ? result.warnings.join("; ") : null,
            submittedAt: isSubmitted ? now : null,
            completedAt: isCompleted ? now : null,
          })
          .returning();

        sendOk(res, { filing }, 201, { warnings: result.warnings });
      } catch (error) {
        captureException(error, "route.formation.filings.persist");
        sendError(
          res,
          500,
          "INTERNAL_ERROR",
          "Failed to persist formation filing.",
        );
      }
    }),
  );

  app.post(
    "/api/formation/filings/:id/refresh-status",
    requireAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const userId = getSessionUserId(req);
      if (!userId) {
        sendError(res, 401, "UNAUTHORIZED", "Authentication required.");
        return;
      }

      const id = parseId(req.params.id);
      if (id === null) {
        sendError(res, 400, "BAD_REQUEST", "Invalid filing id.");
        return;
      }

      const [filing] = await db
        .select()
        .from(formationFilings)
        .where(
          and(
            eq(formationFilings.id, id),
            eq(formationFilings.userId, userId),
          ),
        )
        .limit(1);

      if (!filing) {
        sendError(res, 404, "NOT_FOUND", "Formation filing not found.");
        return;
      }

      if (!filing.externalFilingId) {
        sendError(
          res,
          422,
          "CONFLICT",
          "This filing does not have an external provider id to refresh.",
        );
        return;
      }

      const provider = getFormationProviderForState(filing.stateAbbr);
      const status = await provider.getStatus(filing.externalFilingId);

      const isCompleted =
        status.status === "accepted" || status.status === "rejected";

      const [updated] = await db
        .update(formationFilings)
        .set({
          status: status.status,
          confirmationNumber:
            status.confirmationNumber ?? filing.confirmationNumber,
          receiptUrl: status.receiptUrl ?? filing.receiptUrl,
          providerResponse: status.rawResponse ?? filing.providerResponse,
          completedAt: isCompleted ? new Date() : filing.completedAt,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(formationFilings.id, id),
            eq(formationFilings.userId, userId),
          ),
        )
        .returning();

      sendOk(res, { filing: updated }, 200, { warnings: status.warnings });
    }),
  );
}
