import {
  expect,
  request as playwrightRequest,
  test,
  type APIRequestContext,
} from "@playwright/test";
import { randomUUID } from "node:crypto";
import { totp } from "./totp";

// Must match playwright.production.config.ts: the harness fronts the built
// server with a TLS terminator so Secure session cookies are usable.
const baseURL =
  process.env.E2E_BASE_URL ??
  `https://127.0.0.1:${process.env.E2E_TLS_PORT ?? 5443}`;
const origin = new URL(baseURL).origin;
const adminUsername = process.env.E2E_ADMIN_USERNAME ?? "admin787";
const adminPassword = process.env.E2E_ADMIN_PASSWORD ?? "CiAdminPassword123";
const expectLiveAi = process.env.E2E_EXPECT_LIVE_AI === "true";
const stripeLive = process.env.E2E_STRIPE_LIVE === "true";

/**
 * The production build issues Secure session cookies, which express-session
 * only sets when the request is seen as HTTPS. Deployments terminate TLS at a
 * proxy; the harness reproduces that hop with the forwarded header rather than
 * relaxing the cookie, so the suite exercises the real production settings.
 */
const forwardedHeaders =
  new URL(baseURL).protocol === "https:"
    ? {}
    : { "X-Forwarded-Proto": "https" };

let userApi: APIRequestContext;
let adminApi: APIRequestContext;
let createdPlanId: number;
let asyncJobId: string;

const suffix = randomUUID().replaceAll("-", "").slice(0, 16);
const username = `e2e_${suffix}`;
const email = `${username}@example.test`;
const password = "E2ePassw0rd!2026";

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  userApi = await playwrightRequest.newContext({
    baseURL,
    extraHTTPHeaders: { Origin: origin, ...forwardedHeaders },
    ignoreHTTPSErrors: true,
  });
  adminApi = await playwrightRequest.newContext({
    baseURL,
    extraHTTPHeaders: { Origin: origin, ...forwardedHeaders },
    ignoreHTTPSErrors: true,
  });

  // Formation, wizard and funding sit behind requireProAccess, so the
  // registered free account cannot reach them; the staff account carries the
  // paid entitlement without stubbing the gate out.
  await signInAdmin();
});

/**
 * Staff roles must present a verified TOTP factor, so the suite either answers
 * the login challenge with the configured secret or completes enrollment the
 * way an operator would on first sign-in.
 */
async function signInAdmin(): Promise<void> {
  let secret = process.env.E2E_ADMIN_TOTP_SECRET?.trim() ?? "";

  const login = await adminApi.post("/api/auth/login", {
    data: { username: adminUsername, password: adminPassword },
  });

  if (login.status() === 202) {
    const { challengeToken } = await login.json();
    expect(
      secret,
      "E2E_ADMIN_TOTP_SECRET is required for an enrolled admin",
    ).not.toBe("");
    const verified = await adminApi.post("/api/auth/mfa/verify-login", {
      data: { challengeToken, code: totp(secret) },
    });
    expect(verified.ok()).toBe(true);
    return;
  }

  expect(login.ok()).toBe(true);
  if ((await login.json()).mfaEnrollmentRequired !== true) return;

  const enrollment = await adminApi.post("/api/auth/mfa/enroll");
  expect(enrollment.ok()).toBe(true);
  secret = (await enrollment.json()).secret;
  expect(secret).toBeTruthy();

  const enrolled = await adminApi.post("/api/auth/mfa/verify-enrollment", {
    data: { code: totp(secret) },
  });
  expect(enrolled.ok()).toBe(true);
}

test.afterAll(async () => {
  await userApi.dispose();
  await adminApi.dispose();
});

/**
 * Delivery endpoint the harness points EMAIL_DELIVERY_WEBHOOK_URL at; its
 * /messages endpoint is the suite's mailbox. Login is refused until the address
 * is verified, so the token has to come from a real delivered message.
 */
const emailSinkUrl =
  process.env.E2E_EMAIL_SINK_URL ??
  `http://127.0.0.1:${process.env.E2E_EMAIL_SINK_PORT ?? 5099}`;

async function readVerificationToken(recipient: string): Promise<string> {
  const mailbox = await playwrightRequest.newContext();
  try {
    let token = "";
    await expect
      .poll(
        async () => {
          const response = await mailbox.get(`${emailSinkUrl}/messages`);
          if (!response.ok()) return "";
          const { messages } = (await response.json()) as {
            messages: Array<{
              email?: string;
              type?: string;
              metadata?: { verificationUrl?: string };
            }>;
          };
          const delivered = messages.find(
            (message) =>
              message.email === recipient &&
              message.type === "email_verification",
          );
          const url = delivered?.metadata?.verificationUrl;
          token = url ? (new URL(url).searchParams.get("token") ?? "") : "";
          return token;
        },
        { timeout: 30_000, intervals: [500, 1000, 2000] },
      )
      .not.toBe("");
    return token;
  } finally {
    await mailbox.dispose();
  }
}

test("registration verifies by email and then persists an authenticated session", async () => {
  test.setTimeout(90_000);
  const registration = await userApi.post("/api/auth/register", {
    data: { username, email, password },
  });
  expect(registration.status()).toBe(201);
  const body = await registration.json();
  expect(body.success).toBe(true);
  expect(body.user.username).toBe(username);

  // Unverified accounts must not hold a session or be able to log in.
  expect((await userApi.get("/api/auth/me")).status()).toBe(401);
  const premature = await userApi.post("/api/auth/login", {
    data: { username: email, password },
  });
  expect(premature.status()).toBe(403);

  const token = await readVerificationToken(email);
  const verified = await userApi.get(
    `/api/auth/verify-email?token=${encodeURIComponent(token)}`,
  );
  expect(verified.ok()).toBe(true);

  const login = await userApi.post("/api/auth/login", {
    data: { username: email, password },
  });
  expect(login.ok()).toBe(true);

  const session = await userApi.get("/api/auth/me");
  expect(session.ok()).toBe(true);
  expect((await session.json()).user.username).toBe(username);
});

test("password reset does not disclose whether an account exists", async () => {
  const response = await userApi.post("/api/auth/forgot-password", {
    data: { email: `unknown-${suffix}@example.test` },
  });
  expect(response.ok()).toBe(true);
  expect(JSON.stringify(await response.json())).toContain("reset link");
});

test("formation plan and business-plan scoring persist", async () => {
  const formation = await adminApi.post("/api/formation/plan", {
    data: {
      businessName: "VentureGuide E2E LLC",
      stateAbbr: "NV",
      entityType: "LLC",
      industry: "Professional Services",
      owners: [{ name: "E2E Owner", ownershipPercent: 100 }],
    },
  });
  expect(formation.status()).toBe(201);
  const formationBody = await formation.json();
  expect(formationBody.data.plan.stateAbbr).toBe("NV");
  expect(formationBody.data.savedPackage.id).toBeGreaterThan(0);

  const planData = {
    problem:
      "Small businesses struggle to coordinate formation and compliance work.",
    customer: "US founders and small-business operators.",
    solution:
      "A guided operating platform that coordinates formation, funding, and compliance.",
    market:
      "Millions of active and newly forming small businesses in the United States.",
    revenueModel:
      "Monthly subscription plans with professional service partnerships.",
    acquisitionStrategy:
      "Educational content, referrals, partnerships, and targeted digital campaigns.",
    costs:
      "Cloud hosting, support, compliance research, security, and product development.",
    risks:
      "Regulatory changes, stale source data, provider outages, and customer acquisition costs.",
  };
  const create = await userApi.post("/api/business-plans", {
    data: {
      title: "VentureGuide E2E Plan",
      industry: "Software",
      stage: "operating",
      planData,
    },
  });
  expect(create.status()).toBe(201);
  createdPlanId = (await create.json()).data.plan.id;

  const score = await userApi.post(
    `/api/business-plans/${createdPlanId}/score`,
    {
      data: {},
    },
  );
  expect(score.ok()).toBe(true);
  const scored = await score.json();
  expect(scored.data.scoring.score).toBeGreaterThan(0);
  expect(scored.data.scoring.maxScore).toBe(100);
});

/** Matches shared/financing.ts financingProfileSchema. */
const financingProfile = {
  fundingAmount: 40000,
  intendedUse: "working_capital",
  intendedUseDetails: "Inventory and payroll for an operating services firm.",
  businessStage: "early_revenue",
  formationStatus: "formed",
  monthsInBusiness: 24,
  monthlyRevenue: 25000,
  annualRevenue: 300000,
  monthlyCashFlow: 4000,
  profitable: true,
  creditBand: "700_749",
  existingMonthlyDebtPayments: 500,
  industry: "Professional Services",
  state: "NV",
  desiredFundingSpeed: "within_30_days",
  personalGuaranteeWilling: true,
  equityWilling: false,
  canDocumentIncome: true,
  canProvideBankStatements: true,
  revenuePredictability: "moderate",
  preferredPaths: ["cdfi_microloan"],
};

test("funding and compliance engines return deterministic results", async () => {
  const profile = await adminApi.put("/api/user/funding-profile", {
    data: { profile: financingProfile },
  });
  expect(profile.ok()).toBe(true);

  const eligibility = await adminApi.get("/api/funding/eligibility");
  expect(eligibility.ok()).toBe(true);
  const eligibilityData = (await eligibility.json()).data;
  expect(Array.isArray(eligibilityData.paths)).toBe(true);
  expect(eligibilityData.scoreMeaning).toBe(
    "relative_match_not_approval_probability",
  );

  const compliance = await userApi.post("/api/compliance/evaluate", {
    data: {
      stateAbbr: "NV",
      entityType: "llc",
      hasEmployees: false,
      sellsTaxableGoods: false,
      hasPhysicalLocation: false,
      industry: "Professional Services",
    },
  });
  expect(compliance.ok()).toBe(true);
  expect((await compliance.json()).data.obligations.length).toBeGreaterThan(0);
});

test("document generation follows the configured AI mode", async () => {
  let templates: Array<any> = [];
  await expect
    .poll(
      async () => {
        const response = await userApi.get("/api/documents/types");
        if (!response.ok()) return 0;
        templates = (await response.json()).data;
        return templates.length;
      },
      { timeout: 30000 },
    )
    .toBeGreaterThan(0);

  const template =
    templates.find((item) => item.proOnly !== "true") ?? templates[0];
  const inputs = Object.fromEntries(
    (template.inputFields ?? []).map((field: any) => [
      field.name,
      `E2E value for ${field.label}`,
    ]),
  );
  const generated = await userApi.post("/api/documents/generate", {
    data: { templateSlug: template.slug, inputs },
  });

  if (expectLiveAi) {
    expect(generated.ok()).toBe(true);
    expect((await generated.json()).data.content.length).toBeGreaterThan(20);
  } else {
    expect([200, 503]).toContain(generated.status());
  }
});

test("admin can save wizard progress and complete a durable workflow", async () => {
  test.setTimeout(180_000);
  const wizard = await adminApi.put("/api/wizard/progress", {
    data: {
      currentStep: 3,
      completed: false,
      data: { businessName: "VentureGuide Admin E2E LLC", entityType: "LLC" },
    },
  });
  expect(wizard.ok()).toBe(true);

  const accepted = await adminApi.post("/api/workflows/run", {
    data: {
      workflow: "business_launch",
      mode: "async",
      shadowMl: true,
      input: {
        businessName: "VentureGuide E2E Workflow LLC",
        stateAbbr: "NV",
        entityType: "LLC",
        industry: "Professional Services",
        city: "Las Vegas",
        county: "Clark",
        owners: [{ name: "E2E Owner", ownershipPercent: 100 }],
        providesProfessionalServices: true,
        profile: {
          businessStage: "operating",
          monthlyRevenue: 25000,
          creditScoreRange: "good",
          fundingNeed: 40000,
          preferredCategories: ["microloan"],
        },
        options: [
          {
            id: 1,
            name: "E2E Microloan",
            category: "microloan",
            description: "Working capital for operating businesses.",
            features: ["startup friendly"],
          },
        ],
      },
    },
  });
  expect(accepted.status()).toBe(202);
  asyncJobId = (await accepted.json()).data.jobId;

  await expect
    .poll(
      async () => {
        const status = await adminApi.get(`/api/jobs/${asyncJobId}`);
        if (!status.ok()) return `http-${status.status()}`;
        return (await status.json()).data.status;
      },
      { timeout: 120000, intervals: [500, 1000, 2000] },
    )
    .toBe("completed");

  const metrics = await adminApi.get("/api/admin/jobs/metrics");
  expect(metrics.ok()).toBe(true);
  expect((await metrics.json()).data.completed).toBeGreaterThan(0);
});

test("Stripe publishable configuration is reachable or fails closed", async () => {
  const config = await userApi.get("/api/stripe/config");

  if (!process.env.STRIPE_PUBLISHABLE_KEY?.trim()) {
    // Billing must never advertise a checkout it cannot honour.
    expect(config.status()).toBe(503);
    expect((await config.json()).error).toBeTruthy();
    return;
  }

  expect(config.ok()).toBe(true);
  expect((await config.json()).publishableKey).toBeTruthy();
});

test("Stripe checkout creates a hosted test session when enabled", async () => {
  test.skip(!stripeLive, "Requires an isolated Stripe test environment.");
  const checkout = await userApi.post("/api/stripe/create-checkout-session");
  expect(checkout.ok()).toBe(true);
  expect((await checkout.json()).url).toMatch(
    /^https:\/\/checkout\.stripe\.com\//,
  );
});
