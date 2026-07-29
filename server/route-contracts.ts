/**
 * Authoritative inventory of the production HTTP surface.
 *
 * Every entry represents a route the platform commits to expose. The
 * `route-contracts.test.ts` test asserts that no contract is left in
 * `implemented: false` and that no method+path duplicates slip in.
 *
 * Add new endpoints here when they ship. Do not list endpoints that
 * are only planned; that is what `implemented` is for.
 */

export type RouteAuthPolicy =
  | "public"
  | "user"
  | "pro"
  | "admin"
  | "developer";

export type RouteFeature =
  | "ai"
  | "tutor"
  | "agents"
  | "actions"
  | "capabilities"
  | "health"
  | "auth"
  | "conversation"
  | "funding"
  | "resource"
  | "compliance"
  | "documents"
  | "tools"
  | "partners"
  | "wizard"
  | "stripe"
  | "checklist"
  | "mobile"
  | "admin"
  | "formation"
  | "licenses"
  | "business-plan"
  | "observability"
  | "jobs"
  | "docs";

export interface RouteContract {
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  path: string;
  auth: RouteAuthPolicy;
  feature: RouteFeature;
  implemented: boolean;
  tested: boolean;
  /**
   * Set to true if the web or mobile client SDK calls this route. Drives
   * the client/server drift check in tests/route-contracts.test.ts —
   * any client-used route that lacks an implementation flag fails.
   */
  clientUsed?: boolean;
}

export const routeContracts: ReadonlyArray<RouteContract> = [
  // Health / observability
  { method: "GET", path: "/api/health", auth: "public", feature: "health", implemented: true, tested: true },
  { method: "GET", path: "/api/ready", auth: "public", feature: "health", implemented: true, tested: true },
  { method: "GET", path: "/api/metrics", auth: "admin", feature: "observability", implemented: true, tested: true },
  { method: "GET", path: "/api/metrics.prom", auth: "admin", feature: "observability", implemented: true, tested: true },
  { method: "POST", path: "/api/observability/client-error", auth: "public", feature: "observability", implemented: true, tested: true },

  // Jobs
  { method: "GET", path: "/api/jobs", auth: "admin", feature: "jobs", implemented: true, tested: true },
  { method: "GET", path: "/api/jobs/:jobId", auth: "admin", feature: "jobs", implemented: true, tested: true },

  // Formation (engine-backed)
  { method: "POST", path: "/api/formation/plan", auth: "pro", feature: "formation", implemented: true, tested: true },
  { method: "GET", path: "/api/formation/packages", auth: "pro", feature: "formation", implemented: true, tested: true },
  { method: "GET", path: "/api/formation/packages/:id", auth: "pro", feature: "formation", implemented: true, tested: true },
  { method: "DELETE", path: "/api/formation/packages/:id", auth: "pro", feature: "formation", implemented: true, tested: true },

  // Formation filing execution (provider-backed, honest manual fallback)
  { method: "GET", path: "/api/formation/providers", auth: "pro", feature: "formation", implemented: true, tested: true },
  { method: "GET", path: "/api/formation/filings", auth: "pro", feature: "formation", implemented: true, tested: true },
  { method: "GET", path: "/api/formation/filings/:id", auth: "pro", feature: "formation", implemented: true, tested: true },
  { method: "POST", path: "/api/formation/filings", auth: "pro", feature: "formation", implemented: true, tested: true },
  { method: "POST", path: "/api/formation/filings/:id/refresh-status", auth: "pro", feature: "formation", implemented: true, tested: true },

  // Compliance (state requirements engine)
  { method: "GET", path: "/api/compliance/requirements", auth: "public", feature: "compliance", implemented: true, tested: true },
  { method: "POST", path: "/api/compliance/evaluate", auth: "user", feature: "compliance", implemented: true, tested: true },

  // License discovery engine
  { method: "POST", path: "/api/licenses/discover", auth: "user", feature: "licenses", implemented: true, tested: true },

  // Business plan / investor-readiness engine
  { method: "GET", path: "/api/business-plans", auth: "user", feature: "business-plan", implemented: true, tested: true },
  { method: "POST", path: "/api/business-plans", auth: "user", feature: "business-plan", implemented: true, tested: true },
  { method: "GET", path: "/api/business-plans/:id", auth: "user", feature: "business-plan", implemented: true, tested: true },
  { method: "PUT", path: "/api/business-plans/:id", auth: "user", feature: "business-plan", implemented: true, tested: true },
  { method: "DELETE", path: "/api/business-plans/:id", auth: "user", feature: "business-plan", implemented: true, tested: true },
  { method: "POST", path: "/api/business-plans/:id/score", auth: "user", feature: "business-plan", implemented: true, tested: true },

  // Deterministic financing recommendations and protected workspace
  { method: "GET", path: "/api/funding", auth: "pro", feature: "funding", implemented: true, tested: true },
  { method: "GET", path: "/api/funding/directory", auth: "pro", feature: "funding", implemented: true, tested: true, clientUsed: true },
  { method: "GET", path: "/api/user/funding-profile", auth: "pro", feature: "funding", implemented: true, tested: true, clientUsed: true },
  { method: "PUT", path: "/api/user/funding-profile", auth: "pro", feature: "funding", implemented: true, tested: true, clientUsed: true },
  { method: "GET", path: "/api/funding/recommendations", auth: "pro", feature: "funding", implemented: true, tested: true, clientUsed: true },
  { method: "POST", path: "/api/funding/recommendations", auth: "pro", feature: "funding", implemented: true, tested: true, clientUsed: true },
  { method: "POST", path: "/api/funding/re-evaluate", auth: "pro", feature: "funding", implemented: true, tested: true, clientUsed: true },
  { method: "GET", path: "/api/funding/eligibility", auth: "pro", feature: "funding", implemented: true, tested: true, clientUsed: true },
  { method: "POST", path: "/api/funding/calculator", auth: "pro", feature: "funding", implemented: true, tested: true, clientUsed: true },
  { method: "POST", path: "/api/funding/application-package", auth: "pro", feature: "funding", implemented: true, tested: true, clientUsed: true },
  { method: "GET", path: "/api/user/financing-recommendations", auth: "pro", feature: "funding", implemented: true, tested: true, clientUsed: true },
  { method: "POST", path: "/api/user/financing-recommendations", auth: "pro", feature: "funding", implemented: true, tested: true, clientUsed: true },
  { method: "PATCH", path: "/api/user/financing-recommendations/:id", auth: "pro", feature: "funding", implemented: true, tested: true, clientUsed: true },
  { method: "DELETE", path: "/api/user/financing-recommendations/:id", auth: "pro", feature: "funding", implemented: true, tested: true, clientUsed: true },
  { method: "GET", path: "/api/user/financing-alerts", auth: "pro", feature: "funding", implemented: true, tested: true, clientUsed: true },
  { method: "POST", path: "/api/user/financing-alerts", auth: "pro", feature: "funding", implemented: true, tested: true, clientUsed: true },
  { method: "PATCH", path: "/api/user/financing-alerts/:id", auth: "pro", feature: "funding", implemented: true, tested: true, clientUsed: true },
  { method: "DELETE", path: "/api/user/financing-alerts/:id", auth: "pro", feature: "funding", implemented: true, tested: true, clientUsed: true },
  { method: "GET", path: "/api/user/saved-funding-options", auth: "pro", feature: "funding", implemented: true, tested: true },
  { method: "POST", path: "/api/user/saved-funding-options", auth: "pro", feature: "funding", implemented: true, tested: true },
  { method: "DELETE", path: "/api/user/saved-funding-options/:id", auth: "pro", feature: "funding", implemented: true, tested: true },

  // Tools (engine-backed name generator)
  { method: "GET", path: "/api/tools/usage", auth: "public", feature: "tools", implemented: true, tested: true },
  { method: "POST", path: "/api/tools/name-generator", auth: "public", feature: "tools", implemented: true, tested: true },

  // Conversations (chat surface with provenance)
  { method: "GET", path: "/api/conversations", auth: "user", feature: "conversation", implemented: true, tested: true },
  { method: "POST", path: "/api/conversations", auth: "user", feature: "conversation", implemented: true, tested: true },
  { method: "GET", path: "/api/conversations/:id/messages", auth: "user", feature: "conversation", implemented: true, tested: true },
  { method: "POST", path: "/api/conversations/:id/messages", auth: "user", feature: "conversation", implemented: true, tested: true },
  { method: "POST", path: "/api/conversations/:id/handoff", auth: "user", feature: "conversation", implemented: true, tested: true },

  // Unified action tracking
  { method: "POST", path: "/api/actions/track", auth: "public", feature: "actions", implemented: true, tested: true, clientUsed: true },
  { method: "GET", path: "/api/actions/outbound", auth: "public", feature: "actions", implemented: true, tested: true, clientUsed: true },
  { method: "GET", path: "/api/admin/actions/recent", auth: "admin", feature: "actions", implemented: true, tested: true },
  { method: "GET", path: "/api/admin/actions/summary", auth: "admin", feature: "actions", implemented: true, tested: true },
  { method: "GET", path: "/api/admin/actions/outbound", auth: "admin", feature: "actions", implemented: true, tested: true },
  { method: "GET", path: "/api/admin/actions/outbound/summary", auth: "admin", feature: "actions", implemented: true, tested: true },

  // Capability registry
  { method: "GET", path: "/api/admin/capabilities", auth: "admin", feature: "capabilities", implemented: true, tested: true },
  { method: "GET", path: "/api/admin/route-contracts", auth: "admin", feature: "admin", implemented: true, tested: true },

  // Legacy /api/agents/* compatibility surface (web client)
  { method: "POST", path: "/api/agents/funding/refresh", auth: "admin", feature: "agents", implemented: true, tested: true, clientUsed: true },
  { method: "POST", path: "/api/agents/resources/refresh", auth: "admin", feature: "agents", implemented: true, tested: true, clientUsed: true },
  { method: "POST", path: "/api/agents/compliance/refresh", auth: "admin", feature: "agents", implemented: true, tested: true, clientUsed: true },

  // Saved-document client surface
  { method: "GET", path: "/api/user/documents", auth: "user", feature: "documents", implemented: true, tested: true, clientUsed: true },
  { method: "DELETE", path: "/api/user/documents/:id", auth: "user", feature: "documents", implemented: true, tested: true, clientUsed: true },

  // AI surface
  { method: "GET", path: "/api/ai/status", auth: "public", feature: "ai", implemented: true, tested: true },
  { method: "GET", path: "/api/ai/agents", auth: "public", feature: "agents", implemented: true, tested: true },
  { method: "POST", path: "/api/ai/agents/naming/run", auth: "public", feature: "agents", implemented: true, tested: true },
  { method: "POST", path: "/api/ai/agents/tutor/run", auth: "public", feature: "agents", implemented: true, tested: true },
  { method: "POST", path: "/api/ai/agents/funding_refresh/run", auth: "admin", feature: "agents", implemented: true, tested: true },
  { method: "POST", path: "/api/ai/agents/resources_refresh/run", auth: "admin", feature: "agents", implemented: true, tested: true },
  { method: "POST", path: "/api/ai/agents/pipeline", auth: "admin", feature: "agents", implemented: true, tested: true },
  { method: "POST", path: "/api/ai/tutor/sessions", auth: "user", feature: "tutor", implemented: true, tested: true },
  { method: "GET", path: "/api/ai/tutor/sessions/:id", auth: "user", feature: "tutor", implemented: true, tested: true },
  { method: "POST", path: "/api/ai/tutor/sessions/:id/messages", auth: "user", feature: "tutor", implemented: true, tested: true },
  { method: "GET", path: "/api/admin/ai/status", auth: "admin", feature: "ai", implemented: true, tested: true },
  { method: "GET", path: "/api/admin/ai/runs", auth: "admin", feature: "ai", implemented: true, tested: true },

  // Action rollups (persisted analytics surface)
  { method: "GET", path: "/api/admin/actions/rollups", auth: "admin", feature: "admin", implemented: true, tested: true },
  { method: "POST", path: "/api/admin/actions/rollups/recompute", auth: "admin", feature: "admin", implemented: true, tested: true },

  // Macroprocessing workflow engine
  { method: "POST", path: "/api/workflows/run", auth: "user", feature: "agents", implemented: true, tested: true, clientUsed: true },
  { method: "GET", path: "/api/admin/workflows/microtasks", auth: "admin", feature: "agents", implemented: true, tested: true },

  // ML prediction service boundary
  { method: "POST", path: "/api/ml/predict", auth: "user", feature: "ai", implemented: true, tested: true, clientUsed: true },
  { method: "GET", path: "/api/admin/ml/health", auth: "admin", feature: "ai", implemented: true, tested: true },

  // API docs
  { method: "GET", path: "/docs", auth: "public", feature: "docs", implemented: true, tested: false },
];
