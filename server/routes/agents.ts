import type { Express, Request, Response } from "express";
import { captureException } from "../lib/observability";
import { requireAdminOrDeveloper } from "../middleware/auth";
import { refreshFundingOptionsFromVerifiedCandidates } from "../engines/funding/funding-refresh-engine";
import { refreshResourcesFromVerifiedCandidates } from "../engines/resources/resource-refresh-engine";
import { runComplianceAgent } from "../complianceAgent";

// Backwards-compatibility wrapper for the legacy /api/agents/* paths
// the web client already calls (see client/src/lib/api.ts). The newer
// /api/ai/agents/{name}/run endpoints are the modern surface; these
// two sets coexist so existing pages and the mobile app keep working
// while the client SDK migrates over.
//
// Funding and resource refresh now go through the candidate-then-verify
// engines (AI proposes, URLs are verified, only verified rows are
// written). Compliance refresh delegates to the existing
// runComplianceAgent since that path already validates state-by-state.
export function registerAgentCompatRoutes(app: Express): void {
  app.post(
    "/api/agents/funding/refresh",
    requireAdminOrDeveloper,
    async (_req: Request, res: Response) => {
      try {
        const result = await refreshFundingOptionsFromVerifiedCandidates();
        res.status(result.errors.length === 0 ? 200 : 200).json({
          success: result.added > 0,
          added: result.added,
          rejected: result.rejected,
          unverified: result.unverified,
          errors: result.errors,
          provenance: result.provenance,
        });
      } catch (error) {
        captureException(error, "route.agents.funding.refresh");
        res.status(500).json({
          success: false,
          error: "Funding refresh failed.",
        });
      }
    },
  );

  app.post(
    "/api/agents/resources/refresh",
    requireAdminOrDeveloper,
    async (_req: Request, res: Response) => {
      try {
        const result = await refreshResourcesFromVerifiedCandidates();
        res.status(200).json({
          success: result.added > 0,
          added: result.added,
          rejected: result.rejected,
          unverified: result.unverified,
          errors: result.errors,
          provenance: result.provenance,
        });
      } catch (error) {
        captureException(error, "route.agents.resources.refresh");
        res.status(500).json({
          success: false,
          error: "Resources refresh failed.",
        });
      }
    },
  );

  app.post(
    "/api/agents/compliance/refresh",
    requireAdminOrDeveloper,
    async (_req: Request, res: Response) => {
      try {
        const result = await runComplianceAgent();
        res.status(200).json({
          success: result.errors.length === 0,
          added: result.added,
          errors: result.errors,
        });
      } catch (error) {
        captureException(error, "route.agents.compliance.refresh");
        res.status(500).json({
          success: false,
          error: "Compliance refresh failed.",
        });
      }
    },
  );
}
