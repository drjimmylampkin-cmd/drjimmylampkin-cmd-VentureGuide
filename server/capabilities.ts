/**
 * Capability registry.
 *
 * Each capability is a coherent slice of platform behavior — a thing the
 * product claims it can do — mapped to its public routes and the env
 * vars it depends on. The admin capability endpoint reads this list to
 * report what's ready, what's degraded, and what's disabled.
 *
 * Adding a capability:
 *   1. Add a CapabilityDefinition here.
 *   2. List the routes it exposes (matches route-contracts.ts paths).
 *   3. If the capability requires env vars, list them in requiredEnv.
 *
 * Capability status semantics:
 *   - ready    — all required env present.
 *   - degraded — missing env, but the capability is non-blocking (the app
 *                still runs without it, e.g. AI features). Returned for
 *                ai/billing categories so deployments can surface
 *                "live AI off" without flagging the whole app red.
 *   - disabled — missing env and the capability cannot function at all.
 */

export type CapabilityStatus = "ready" | "degraded" | "disabled";

export type CapabilityCategory =
  | "core"
  | "ai"
  | "billing"
  | "content"
  | "mobile"
  | "admin"
  | "background";

export interface CapabilityDefinition {
  id: string;
  label: string;
  category: CapabilityCategory;
  /**
   * Each entry is a requirement that must be satisfied for the capability
   * to be `ready`. A plain string requires that single env var. A nested
   * array is an "any-of" group — the requirement is satisfied if *any* key
   * in the group is present. This lets a capability accept either a raw
   * secret or a managed-integration alias (e.g. the Replit OpenAI
   * integration's AI_INTEGRATIONS_OPENAI_API_KEY) without being flagged as
   * degraded when only the alias is set.
   */
  requiredEnv?: Array<string | string[]>;
  routes: string[];
}

export interface CapabilityStatusReport extends CapabilityDefinition {
  status: CapabilityStatus;
  missingEnv: string[];
}

// OpenAI access is satisfied by either a raw key or the managed-integration
// alias. getOpenAIApiKey() in ./env resolves the same pair, so the capability
// report stays consistent with what the AI flows actually use at runtime.
const OPENAI_REQUIREMENT: ReadonlyArray<string> = [
  "OPENAI_API_KEY",
  "AI_INTEGRATIONS_OPENAI_API_KEY",
];

export const capabilities: ReadonlyArray<CapabilityDefinition> = [
  {
    id: "auth",
    label: "Authentication",
    category: "core",
    requiredEnv: ["SESSION_SECRET"],
    routes: ["/api/auth/login", "/api/auth/register", "/api/auth/me"],
  },
  {
    id: "ai-chat",
    label: "AI Chat",
    category: "ai",
    requiredEnv: [[...OPENAI_REQUIREMENT]],
    routes: ["/api/conversations/:id/messages"],
  },
  {
    id: "ai-documents",
    label: "AI Document Generation",
    category: "ai",
    requiredEnv: [[...OPENAI_REQUIREMENT]],
    routes: ["/api/documents/generate"],
  },
  {
    id: "ai-naming",
    label: "AI Business Naming",
    category: "ai",
    requiredEnv: [[...OPENAI_REQUIREMENT]],
    routes: ["/api/tools/name-generator", "/api/ai/agents/naming/run"],
  },
  {
    id: "ai-tutor",
    label: "AI Tutor",
    category: "ai",
    requiredEnv: [[...OPENAI_REQUIREMENT]],
    routes: [
      "/api/ai/tutor/sessions",
      "/api/ai/tutor/sessions/:id",
      "/api/ai/tutor/sessions/:id/messages",
    ],
  },
  {
    id: "ai-agents",
    label: "AI Agents",
    category: "ai",
    requiredEnv: [[...OPENAI_REQUIREMENT]],
    routes: [
      "/api/ai/agents",
      "/api/ai/agents/naming/run",
      "/api/ai/agents/tutor/run",
      "/api/ai/agents/pipeline",
    ],
  },
  {
    id: "funding",
    label: "Funding Library",
    category: "content",
    routes: ["/api/funding", "/api/funding/recommendations"],
  },
  {
    id: "resources",
    label: "Resource Library",
    category: "content",
    routes: ["/api/resources"],
  },
  {
    id: "compliance",
    label: "Compliance Guidance",
    category: "core",
    routes: [
      "/api/compliance/states",
      "/api/compliance/requirements",
    ],
  },
  {
    id: "formation",
    label: "Formation Planner",
    category: "core",
    routes: [
      "/api/formation/plan",
      "/api/formation/packages",
      "/api/formation/packages/:id",
    ],
  },
  {
    id: "billing",
    label: "Stripe Billing",
    category: "billing",
    requiredEnv: ["STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET"],
    routes: [
      "/api/stripe/create-checkout-session",
      "/api/stripe/webhook",
    ],
  },
  {
    id: "worker",
    label: "Background Worker",
    category: "background",
    routes: ["/api/jobs", "/api/jobs/:jobId"],
  },
  {
    id: "admin",
    label: "Admin Surface",
    category: "admin",
    routes: [
      "/api/admin/capabilities",
      "/api/admin/route-contracts",
    ],
  },
];

function resolveStatus(
  category: CapabilityCategory,
  missingEnv: string[],
): CapabilityStatus {
  if (missingEnv.length === 0) return "ready";
  // AI and billing degrade gracefully — the app still serves the rest
  // of its surface. Anything else is fully disabled when env is missing.
  return category === "ai" || category === "billing" ? "degraded" : "disabled";
}

export function getCapabilityStatuses(
  env: NodeJS.ProcessEnv = process.env,
): CapabilityStatusReport[] {
  return capabilities.map((capability) => {
    const missingEnv: string[] = [];
    for (const requirement of capability.requiredEnv ?? []) {
      const alternatives = Array.isArray(requirement)
        ? requirement
        : [requirement];
      const satisfied = alternatives.some((key) => Boolean(env[key]));
      // Report the canonical (first) key when a requirement group is
      // unmet, so the message stays stable regardless of which alias
      // a deployment chooses.
      if (!satisfied) missingEnv.push(alternatives[0]);
    }
    return {
      ...capability,
      status: resolveStatus(capability.category, missingEnv),
      missingEnv,
    };
  });
}

export function summarizeCapabilities(
  reports: CapabilityStatusReport[],
): { total: number; ready: number; degraded: number; disabled: number } {
  return {
    total: reports.length,
    ready: reports.filter((r) => r.status === "ready").length,
    degraded: reports.filter((r) => r.status === "degraded").length,
    disabled: reports.filter((r) => r.status === "disabled").length,
  };
}
