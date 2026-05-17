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
      const json = (await res.json()) as { error?: string; message?: string };
      message = json.error ?? json.message ?? message;
    } catch (parseError) {
      console.debug("api: error response body was not JSON, using statusText", parseError);
    }
    throw new Error(`${res.status}: ${message}`);
  }

  // 204 No Content
  if (res.status === 204) return undefined as T;

  return res.json() as Promise<T>;
}

// ─── Types ────────────────────────────────────────────────────────────────────

export interface User {
  id: string;
  username: string;
  email: string;
  role: string;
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
    request<{ success: boolean; user: User }>("POST", "/api/auth/login", {
      username,
      password,
    }),
  register: (username: string, email: string, password: string) =>
    request<{ success: boolean; user: User }>("POST", "/api/auth/register", {
      username,
      email,
      password,
    }),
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

export const conversationsApi = {
  list: () => request<Conversation[]>("GET", "/api/conversations"),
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
  list: () => request<{ data: FundingOption[] }>("GET", "/api/funding"),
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

export const stripeApi = {
  getConfig: () =>
    request<{ publishableKey: string }>("GET", "/api/stripe/config"),
  /**
   * Open Stripe checkout for the Pro subscription.
   * @param plan "monthly" ($9/mo) or "annual" ($79/yr).
   */
  createCheckoutSession: (plan: "monthly" | "annual" = "monthly") =>
    request<{ url: string }>("POST", "/api/stripe/create-checkout-session", {
      plan,
    }),
  createPortalSession: () =>
    request<{ url: string }>("POST", "/api/stripe/create-portal-session"),
  /** One-time $99 File-For-Me concierge fee. */
  createFileForMeCheckout: (formationServiceRequestId: number) =>
    request<{ url: string }>("POST", "/api/stripe/file-for-me-checkout", {
      formationServiceRequestId,
    }),
  /** One-time expedited document review fee. */
  createDocumentReviewCheckout: (documentReviewRequestId: number) =>
    request<{ url: string }>("POST", "/api/stripe/document-review-checkout", {
      documentReviewRequestId,
    }),
};

// ─── Formation service ("File for Me") ────────────────────────────────────────

interface FormationServiceIntake {
  businessName: string;
  state: { name: string; abbr: string };
  entityType: "LLC" | "C-Corp" | "S-Corp";
  addressType?: string;
  naicsCode?: string;
  contactPhone?: string;
  notes?: string;
}

export const formationServiceApi = {
  submit: (intake: FormationServiceIntake) =>
    request<{ data: { id: number; status: string } }>(
      "POST",
      "/api/formation-service",
      intake,
    ),
  list: () =>
    request<{ data: Array<{ id: number; status: string; createdAt: string }> }>(
      "GET",
      "/api/formation-service",
    ),
};

// ─── Document review (attorney queue) ─────────────────────────────────────────

export const documentReviewApi = {
  request: (input: {
    templateSlug: string;
    documentTitle: string;
    documentContent: string;
    expedited?: boolean;
  }) =>
    request<{ data: { id: number; status: string } }>(
      "POST",
      "/api/document-reviews",
      input,
    ),
  list: () =>
    request<{
      data: Array<{
        id: number;
        templateSlug: string;
        status: string;
        requestedAt: string;
      }>;
    }>("GET", "/api/document-reviews"),
};

// ─── Health ───────────────────────────────────────────────────────────────────

export const healthApi = {
  check: () => request<HealthStatus>("GET", "/api/health"),
  ready: () => request<ReadinessStatus>("GET", "/api/ready"),
};
