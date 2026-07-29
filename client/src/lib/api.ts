import type {
  FinancingAlert,
  FinancingApplicationPackage,
  FinancingCalculationInput,
  FinancingCalculationResult,
  FinancingPathId,
  FinancingProfileInput,
  FinancingReadinessReport,
  FinancingRecommendationRun,
  SavedFinancingRecommendation,
} from "@shared/financing";

/**
 * Central typed API SDK for VentureGuide.
 * All network calls go through this layer — no raw fetch() in components.
 *
 * Conventions:
 *  - All requests include credentials (session cookie)
 *  - Throws on non-2xx responses with a descriptive error
 *  - GET queries use TanStack Query; mutations return the typed response
 */

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Server responses come in three shapes during the envelope migration:
 *   - new:    { ok: true, data, meta }
 *   - legacy: { data, ...extras }
 *   - raw:    the data object itself
 *
 * Existing call sites already type their TypeParameter as the wrapper
 * shape (e.g. `request<{ data: User[] }>`), so we preserve the wrapper
 * for backward compatibility but flatten the new envelope down to the
 * legacy `{ data }` shape so nothing has to change at the call site.
 *
 * Error responses come in two shapes:
 *   - new:    { ok: false, error: { code, message, details }, meta }
 *   - legacy: { error: string, message?: string, ... }
 * The error parser handles both.
 */
type LegacyEnvelope<T> = { data: T };
type NewEnvelope<T> = {
  ok: true;
  data: T;
  meta?: Record<string, unknown>;
};

function isNewEnvelope<T>(value: unknown): value is NewEnvelope<T> {
  return (
    typeof value === "object" &&
    value !== null &&
    "ok" in value &&
    (value as { ok?: unknown }).ok === true &&
    "data" in value
  );
}

function unwrapResponse<T>(json: unknown): T {
  // New envelope → flatten into the legacy { data, ...meta } shape so
  // existing call sites that look at `.data` keep working unchanged.
  if (isNewEnvelope<unknown>(json)) {
    const envelope = json as NewEnvelope<unknown> & Record<string, unknown>;
    const flattened: Record<string, unknown> = { data: envelope.data };
    if (envelope.meta) {
      flattened.meta = envelope.meta;
    }
    return flattened as T;
  }
  return json as T;
}

function parseErrorMessage(json: unknown, fallback: string): string {
  if (typeof json !== "object" || json === null) return fallback;
  const obj = json as {
    error?: string | { message?: string; code?: string };
    message?: string;
  };
  if (typeof obj.error === "string") return obj.error;
  if (obj.error && typeof obj.error === "object" && typeof obj.error.message === "string") {
    return obj.error.message;
  }
  if (typeof obj.message === "string") return obj.message;
  return fallback;
}

async function request<T>(
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
  path: string,
  body?: unknown,
): Promise<T> {
  const res = await fetch(path, {
    method,
    credentials: "include",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!res.ok) {
    let message = res.statusText;
    try {
      const json = await res.json();
      message = parseErrorMessage(json, res.statusText);
    } catch (parseError) {
      console.debug("api: error response body was not JSON, using statusText", parseError);
    }
    throw new Error(`${res.status}: ${message}`);
  }

  // 204 No Content
  if (res.status === 204) return undefined as T;

  const json = await res.json();
  return unwrapResponse<T>(json);
}

// ─── Types ────────────────────────────────────────────────────────────────────

export interface User {
  id: string;
  username: string;
  email: string;
  role: string;
  subscriptionStatus: string;
  emailVerified: boolean;
  mfaVerified: boolean;
  mfaEnrollmentRequired: boolean;
}

export interface Conversation {
  id: number;
  title: string;
  status: string;
  context: Record<string, unknown> | null;
  createdAt: string;
}

export interface Message {
  id: number;
  conversationId: number;
  role: "user" | "assistant" | "system";
  content: string;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface FundingOption {
  id: number;
  name: string;
  category: string;
  iconType: string;
  description: string;
  features: string[];
  ctaText: string;
  url: string;
  sourceAuthority: string;
  active: string;
}

export interface Resource {
  id: number;
  title: string;
  type: string;
  format: string;
  description: string;
  url: string;
  sourceAuthority: string;
  active: string;
}

export interface StateCompliance {
  id: number;
  stateAbbr: string;
  stateName: string;
  entityTypes: string[];
  llcFormationFee: number | null;
  corpFormationFee: number | null;
  annualReportFee: number | null;
  annualReportDueDate: string | null;
  franchiseTaxInfo: string | null;
  sosUrl: string | null;
  filingSpeed: string | null;
}

export interface DocumentTemplate {
  id: number;
  slug: string;
  name: string;
  description: string;
  category: string;
  proOnly: string;
  inputFields: Array<{
    key: string;
    label: string;
    type: string;
    required: boolean;
  }>;
}

export interface GeneratedDocument {
  id: number;
  templateSlug: string;
  templateName: string;
  category: string;
  title: string;
  content: string;
  inputs: Record<string, string>;
  createdAt: string;
}

export interface Partner {
  id: number;
  name: string;
  category: string;
  description: string;
  logoUrl: string | null;
  affiliateUrl: string | null;
  regularUrl: string | null;
  commissionType: string | null;
  recommended: string;
  wizardSteps: number[];
  features: string[];
  active: string;
}

export interface WizardProgress {
  id: number;
  currentStep: number;
  data: Record<string, unknown>;
  completed: string;
  updatedAt: string;
}

export interface NameSuggestion {
  name: string;
  risk: "low" | "medium";
  explanation: string;
}

export interface HealthStatus {
  status: "ok";
  timestamp: string;
  uptime: number;
}

export interface ReadinessStatus {
  status: "ready" | "degraded";
  db: "ok" | "error";
  timestamp: string;
}

// ─── Auth ─────────────────────────────────────────────────────────────────────

export const authApi = {
  me: () => request<{ user: User } | null>("GET", "/api/auth/me"),
  login: (username: string, password: string) =>
    request<{
      success: boolean;
      user?: User;
      mfaRequired?: boolean;
      challengeToken?: string;
      expiresAt?: string;
    }>("POST", "/api/auth/login", {
      username,
      password,
    }),
  register: (username: string, email: string, password: string) =>
    request<{ success: boolean; user: User }>("POST", "/api/auth/register", {
      username,
      email,
      password,
    }),
  resendVerification: (email: string) =>
    request<{
      success: boolean;
      message: string;
      delivery?: "email" | "admin-review";
      debug?: { verificationUrl?: string };
    }>("POST", "/api/auth/resend-verification", { email }),
  verifyEmail: (token: string) =>
    request<{ success: boolean; message: string }>(
      "GET",
      `/api/auth/verify-email?token=${encodeURIComponent(token)}`,
    ),
  acceptAdminInvitation: (token: string, password: string) =>
    request<{ success: boolean; nextStep: string }>(
      "POST",
      "/api/auth/admin-invitation/accept",
      { token, password },
    ),
  getMfaStatus: () =>
    request<{
      success: boolean;
      configured: boolean;
      enabled: boolean;
      mfaVerified: boolean;
      enrollmentRequired: boolean;
    }>("GET", "/api/auth/mfa/status"),
  beginMfaEnrollment: () =>
    request<{ success: boolean; secret: string; otpauthUri: string }>(
      "POST",
      "/api/auth/mfa/enroll",
      {},
    ),
  verifyMfaEnrollment: (code: string) =>
    request<{
      success: boolean;
      recoveryCodes?: string[];
      warning?: string;
    }>("POST", "/api/auth/mfa/verify-enrollment", { code }),
  logout: () => request<{ success: boolean }>("POST", "/api/auth/logout"),
  forgotPassword: (email: string) =>
    request<{
      success: boolean;
      message: string;
      debug?: { mode: string; resetUrl: string; expiresAt: string };
    }>("POST", "/api/auth/forgot-password", { email }),
  resetPassword: (token: string, password: string) =>
    request<{ success: boolean; message: string }>(
      "POST",
      "/api/auth/reset-password",
      { token, password },
    ),
};

// ─── Conversations ────────────────────────────────────────────────────────────

export interface PaginatedConversations {
  data: Conversation[];
  total: number;
  limit: number;
  offset: number;
}

export const conversationsApi = {
  list: (params?: { limit?: number; offset?: number }) => {
    const query = new URLSearchParams();
    if (params?.limit !== undefined) query.set("limit", String(params.limit));
    if (params?.offset !== undefined) query.set("offset", String(params.offset));
    const suffix = query.toString() ? `?${query}` : "";
    return request<PaginatedConversations>("GET", `/api/conversations${suffix}`);
  },
  create: (title?: string, context?: Record<string, unknown>) =>
    request<Conversation>("POST", "/api/conversations", { title, context }),
  getMessages: (conversationId: number) =>
    request<Message[]>("GET", `/api/conversations/${conversationId}/messages`),
  sendMessage: (
    conversationId: number,
    content: string,
    context?: Record<string, unknown>,
  ) =>
    request<Message>("POST", `/api/conversations/${conversationId}/messages`, {
      content,
      context,
    }),
  handoff: (conversationId: number, reason?: string) =>
    request<{ success: boolean }>(
      "POST",
      `/api/conversations/${conversationId}/handoff`,
      { reason },
    ),
};

// ─── Funding ──────────────────────────────────────────────────────────────────

export const fundingApi = {
  list: () =>
    request<{
      data: FundingOption[];
      total: number;
      disclosure: string;
    }>("GET", "/api/funding/directory"),
  getProfile: () =>
    request<{ data: FinancingProfileInput | null }>(
      "GET",
      "/api/user/funding-profile",
    ),
  saveProfile: (profile: FinancingProfileInput) =>
    request<{ data: FinancingProfileInput }>(
      "PUT",
      "/api/user/funding-profile",
      profile,
    ),
  getLatestRecommendations: () =>
    request<{
      data: FinancingRecommendationRun | null;
      historyCount: number;
      profileChangedSinceRun: boolean;
    }>("GET", "/api/funding/recommendations"),
  generateRecommendations: (profile?: FinancingProfileInput) =>
    request<{ data: FinancingRecommendationRun }>(
      "POST",
      "/api/funding/recommendations",
      profile ? { profile } : {},
    ),
  reEvaluate: (profile?: FinancingProfileInput) =>
    request<{ data: FinancingRecommendationRun; message: string }>(
      "POST",
      "/api/funding/re-evaluate",
      profile ? { profile } : {},
    ),
  getEligibility: () =>
    request<{
      data: {
        readiness: FinancingReadinessReport;
        paths: Array<{
          pathId: FinancingPathId;
          name: string;
          fitScore: number;
          eligibilityMet: string[];
          readinessGaps: string[];
        }>;
        excludedPaths: Array<{ pathId: FinancingPathId; reason: string }>;
        scoreMeaning: "relative_match_not_approval_probability";
      };
    }>("GET", "/api/funding/eligibility"),
  calculate: (input: FinancingCalculationInput) =>
    request<{ data: FinancingCalculationResult }>(
      "POST",
      "/api/funding/calculator",
      input,
    ),
  buildApplicationPackage: (
    selectedPaths: FinancingPathId[],
    profile?: FinancingProfileInput,
  ) =>
    request<{ data: FinancingApplicationPackage }>(
      "POST",
      "/api/funding/application-package",
      { selectedPaths, ...(profile ? { profile } : {}) },
    ),
  listSavedRecommendations: () =>
    request<{ data: SavedFinancingRecommendation[] }>(
      "GET",
      "/api/user/financing-recommendations",
    ),
  saveRecommendation: (
    pathId: FinancingPathId,
    notes?: string | null,
  ) =>
    request<{ data: SavedFinancingRecommendation }>(
      "POST",
      "/api/user/financing-recommendations",
      { pathId, notes },
    ),
  updateSavedRecommendation: (
    id: string,
    updates: {
      notes?: string | null;
      status?: SavedFinancingRecommendation["status"];
    },
  ) =>
    request<{ data: SavedFinancingRecommendation }>(
      "PATCH",
      `/api/user/financing-recommendations/${encodeURIComponent(id)}`,
      updates,
    ),
  deleteSavedRecommendation: (id: string) =>
    request<void>(
      "DELETE",
      `/api/user/financing-recommendations/${encodeURIComponent(id)}`,
    ),
  listAlerts: () =>
    request<{ data: FinancingAlert[] }>(
      "GET",
      "/api/user/financing-alerts",
    ),
  createAlert: (input: {
    savedRecommendationId?: string | null;
    title: string;
    dueAt: string;
  }) =>
    request<{ data: FinancingAlert }>(
      "POST",
      "/api/user/financing-alerts",
      input,
    ),
  updateAlert: (
    id: string,
    updates: {
      title?: string;
      dueAt?: string;
      status?: FinancingAlert["status"];
    },
  ) =>
    request<{ data: FinancingAlert }>(
      "PATCH",
      `/api/user/financing-alerts/${encodeURIComponent(id)}`,
      updates,
    ),
  deleteAlert: (id: string) =>
    request<void>(
      "DELETE",
      `/api/user/financing-alerts/${encodeURIComponent(id)}`,
    ),
  refreshAgent: () =>
    request<{ success: boolean }>("POST", "/api/agents/funding/refresh"),
};

// ─── Resources ────────────────────────────────────────────────────────────────

export const resourcesApi = {
  list: () => request<{ data: Resource[] }>("GET", "/api/resources"),
  refreshAgent: () =>
    request<{ success: boolean }>("POST", "/api/agents/resources/refresh"),
};

// ─── Compliance ───────────────────────────────────────────────────────────────

export const complianceApi = {
  listStates: () =>
    request<{ data: StateCompliance[] }>("GET", "/api/compliance/states"),
  getState: (abbr: string) =>
    request<{ data: StateCompliance }>("GET", `/api/compliance/states/${abbr}`),
  refreshAgent: () =>
    request<{ success: boolean }>("POST", "/api/agents/compliance/refresh"),
};

// ─── Documents ────────────────────────────────────────────────────────────────

export const documentsApi = {
  listTypes: () =>
    request<{ data: DocumentTemplate[] }>("GET", "/api/documents/types"),
  generate: (templateSlug: string, inputs: Record<string, string>) =>
    request<{ data: GeneratedDocument }>("POST", "/api/documents/generate", {
      templateSlug,
      inputs,
    }),
};

// ─── Tools ────────────────────────────────────────────────────────────────────

export const toolsApi = {
  generateNames: (
    industry: string,
    keywords?: string,
    state?: string,
    entityType?: "LLC" | "Corporation" | "Both",
  ) =>
    request<{ data: NameSuggestion[] }>("POST", "/api/tools/name-generator", {
      industry,
      keywords,
      state,
      entityType,
    }),
};

// ─── Partners ─────────────────────────────────────────────────────────────────

export const partnersApi = {
  list: (params?: { category?: string; wizardStep?: number }) => {
    const qs = params
      ? `?${new URLSearchParams(
          Object.entries(params)
            .filter(([, v]) => v != null)
            .map(([k, v]) => [k, String(v)]),
        )}`
      : "";
    return request<{ data: Partner[] }>("GET", `/api/partners${qs}`);
  },
};

// ─── Email Leads ──────────────────────────────────────────────────────────────

export const emailLeadsApi = {
  capture: (email: string, source: string, context?: Record<string, unknown>) =>
    request<{ success: boolean; id: number }>("POST", "/api/email-leads", {
      email,
      source,
      context,
    }),
};

// ─── Wizard ───────────────────────────────────────────────────────────────────

export const wizardApi = {
  getProgress: () =>
    request<{ data: WizardProgress | null }>("GET", "/api/wizard/progress"),
  saveProgress: (
    currentStep: number,
    data: Record<string, unknown>,
    completed?: boolean,
  ) =>
    request<{ data: WizardProgress }>("PUT", "/api/wizard/progress", {
      currentStep,
      data,
      completed,
    }),
  listDocuments: () =>
    request<{ data: GeneratedDocument[] }>("GET", "/api/user/documents"),
  deleteDocument: (id: number) =>
    request<{ success: boolean }>("DELETE", `/api/user/documents/${id}`),
};

// ─── Stripe ───────────────────────────────────────────────────────────────────

export interface StripeReconciliation {
  userId: string;
  customerId: string | null;
  organizationId: string | null;
  subscriptionId: string | null;
  subscriptionStatus: string;
  entitled: boolean;
}

export const stripeApi = {
  getConfig: () =>
    request<{ publishableKey: string }>("GET", "/api/stripe/config"),
  createCheckoutSession: () =>
    request<{ url: string }>("POST", "/api/stripe/create-checkout-session"),
  createPortalSession: () =>
    request<{ url: string }>("POST", "/api/stripe/create-portal-session"),
  reconcileSubscription: () =>
    request<{ data: StripeReconciliation }>("POST", "/api/stripe/reconcile"),
};

// ─── Health ───────────────────────────────────────────────────────────────────

export const healthApi = {
  check: () => request<HealthStatus>("GET", "/api/health"),
  ready: () => request<ReadinessStatus>("GET", "/api/ready"),
};
