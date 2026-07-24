import {
  expect,
  request as playwrightRequest,
  test,
  type APIRequestContext,
} from "@playwright/test";

const baseURL = process.env.E2E_BASE_URL ?? `http://127.0.0.1:${process.env.E2E_PORT ?? 5000}`;
const adminUsername = process.env.E2E_ADMIN_USERNAME ?? "admin787";
const adminPassword = process.env.E2E_ADMIN_PASSWORD ?? "CiAdminPassword123";
const expectLiveAi = process.env.E2E_EXPECT_LIVE_AI === "true";
const stripeLive = process.env.E2E_STRIPE_LIVE === "true";

let userApi: APIRequestContext;
let adminApi: APIRequestContext;
let createdPlanId: number;
let asyncJobId: string;

const suffix = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;
const username = `e2e_${suffix}`.replace(/[^a-zA-Z0-9_]/g, "_");
const email = `${username}@example.test`;
const password = "E2ePassword123";

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  userApi = await playwrightRequest.newContext({ baseURL });
  adminApi = await playwrightRequest.newContext({ baseURL });
});

test.afterAll(async () => {
  await userApi.dispose();
  await adminApi.dispose();
});

test("registration and login persist authenticated sessions", async () => {
  const registration = await userApi.post("/api/auth/register", {
    data: { username, email, password },
  });
  expect(registration.status()).toBe(201);
  const body = await registration.json();
  expect(body.success).toBe(true);
  expect(body.user.username).toBe(username);

  const session = await userApi.get("/api/auth/me");
  expect(session.ok()).toBe(true);

  const freshLogin = await playwrightRequest.newContext({ baseURL });
  const login = await freshLogin.post("/api/auth/login", {
    data: { username: email, password },
  });
  expect(login.ok()).toBe(true);
  await freshLogin.dispose();
});

test("password reset does not disclose whether an account exists", async () => {
  const response = await userApi.post("/api/auth/forgot-password", {
    data: { email: `unknown-${suffix}@example.test` },
  });
  expect(response.ok()).toBe(true);
  const body = await response.json();
  expect(JSON.stringify(body)).toContain("reset link");
});

test("formation profile and business-plan scoring persist", async () => {
  const formation = await userApi.put("/api/formation/profile", {
    data: {
      businessName: "VentureGuide E2E LLC",
      entityType: "LLC",
      selectedState: { abbr: "NV", name: "Nevada" },
      industry: "Professional Services",
    },
  });
  expect([200, 201]).toContain(formation.status());

  const planData = {
    problem: "Small businesses struggle to coordinate formation and compliance work.",
    customer: "US founders and small-business operators.",
    solution: "A guided operating platform that coordinates formation, funding, and compliance.",
    market: "Millions of active and newly forming small businesses in the United States.",
    revenueModel: "Monthly subscription plans with professional service partnerships.",
    acquisitionStrategy: "Educational content, referrals, partnerships, and targeted digital campaigns.",
    costs: "Cloud hosting, support, compliance research, security, and product development.",
    risks: "Regulatory changes, stale source data, provider outages, and customer acquisition costs.",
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

  const score = await userApi.post(`/api/business-plans/${createdPlanId}/score`, {
    data: {},
  });
  expect(score.ok()).toBe(true);
  const scored = await score.json();
  expect(scored.data.scoring.score).toBeGreaterThan(0);
  expect(scored.data.scoring.maxScore).toBe(100);
});

test("funding and compliance engines return deterministic results", async () => {
  const profile = await userApi.put("/api/user/funding-profile", {
    data: {
      businessStage: "operating",
      monthlyRevenue: 25000,
      creditScoreRange: "good",
      fundingNeed: 40000,
      preferredCategories: ["microloan"],
    },
  });
  expect(profile.ok()).toBe(true);

  const eligibility = await userApi.get("/api/funding/eligibility");
  expect(eligibility.ok()).toBe(true);
  expect(Array.isArray((await eligibility.json()).data)).toBe(true);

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
  const complianceBody = await compliance.json();
  expect(complianceBody.data.obligations.length).toBeGreaterThan(0);
});

test("document generation follows the configured AI mode", async () => {
  const types = await userApi.get("/api/documents/types");
  expect(types.ok()).toBe(true);
  const templates = (await types.json()).data as Array<any>;
  expect(templates.length).toBeGreaterThan(0);
  const template = templates.find((item) => item.proOnly !== "true") ?? templates[0];
  const inputs = Object.fromEntries(
    (template.inputFields ?? []).map((field: any) => [field.name, `E2E value for ${field.label}`]),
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

test("admin can enqueue and observe a completed durable workflow", async () => {
  const login = await adminApi.post("/api/auth/login", {
    data: { username: adminUsername, password: adminPassword },
  });
  expect(login.ok()).toBe(true);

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

test("Stripe configuration and optional checkout path are reachable", async () => {
  const config = await userApi.get("/api/stripe/config");
  expect(config.ok()).toBe(true);
  expect((await config.json()).publishableKey).toBeTruthy();

  test.skip(!stripeLive, "Set E2E_STRIPE_LIVE=true only in an isolated Stripe test environment.");
  const checkout = await userApi.post("/api/stripe/create-checkout-session");
  expect(checkout.ok()).toBe(true);
  expect((await checkout.json()).url).toMatch(/^https:\/\/checkout\.stripe\.com\//);
});
