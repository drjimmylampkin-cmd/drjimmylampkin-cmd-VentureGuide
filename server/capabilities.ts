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
  requiredEnv?: string[];
  routes: string[];
}

export interface CapabilityStatusReport extends CapabilityDefinition {
  status: CapabilityStatus;
  missingEnv: string[];
}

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
    requiredEnv: ["OPENAI_API_KEY"],
    routes: ["/api/conversations/:id/messages"],
  },
  {
    id: "ai-documents",
    label: "AI Document Generation",
    category: "ai",
    requiredEnv: ["OPENAI_API_KEY"],
    routes: ["/api/documents/generate"],
  },
  {
    id: "ai-naming",
    label: "AI Business Naming",
    category: "ai",
    requiredEnv: ["OPENAI_API_KEY"],
    routes: ["/api/tools/name-generator", "/api/ai/agents/naming/run"],
  },
  {
    id: "ai-tutor",
    label: "AI Tutor",
    category: "ai",
    requiredEnv: ["OPENAI_API_KEY"],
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
    requiredEnv: ["OPENAI_API_KEY"],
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
    const missingEnv = (capability.requiredEnv ?? []).filter(
      (key) => !env[key],
    );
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
