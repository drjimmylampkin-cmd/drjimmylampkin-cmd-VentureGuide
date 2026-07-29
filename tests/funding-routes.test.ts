import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type {
  FinancingProfileInput,
  FinancingWorkspace,
} from "@shared/financing";

vi.mock("../server/db", () => ({
  db: {
    select: vi.fn(),
    insert: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock("../server/auth", () => ({
  getUserById: vi.fn(),
}));

vi.mock("../server/fundingAgent", () => ({
  seedFundingOptions: vi.fn().mockResolvedValue(undefined),
  runFundingAgent: vi.fn().mockResolvedValue({ added: 2, errors: [] }),
}));

vi.mock("../server/startupTasks", () => ({
  runStartupTask: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("../server/jobQueue", () => ({
  enqueueJob: vi.fn().mockResolvedValue({ id: "job-1" }),
}));

vi.mock("../server/lib/observability", () => ({
  captureException: vi.fn(),
}));

vi.mock("../server/services/financing-workspace.service", () => {
  class FinancingWorkspaceError extends Error {
    constructor(
      message: string,
      readonly statusCode: 400 | 404 = 400,
    ) {
      super(message);
    }
  }
  return {
    FinancingWorkspaceError,
    getFinancingWorkspace: vi.fn(),
    saveFinancingProfile: vi.fn(),
    saveRecommendationRun: vi.fn(),
    saveFinancingRecommendation: vi.fn(),
    updateSavedFinancingRecommendation: vi.fn(),
    deleteSavedFinancingRecommendation: vi.fn(),
    createFinancingAlert: vi.fn(),
    updateFinancingAlert: vi.fn(),
    deleteFinancingAlert: vi.fn(),
  };
});

import { getUserById } from "../server/auth";
import { registerFundingRoutes } from "../server/routes/funding";
import {
  getFinancingWorkspace,
  saveFinancingProfile,
  saveFinancingRecommendation,
  saveRecommendationRun,
} from "../server/services/financing-workspace.service";

function profile(): FinancingProfileInput {
  return {
    fundingAmount: 30_000,
    intendedUse: "working_capital",
    intendedUseDetails:
      "Purchase inventory, fund payroll, and preserve an operating reserve.",
    businessStage: "early_revenue",
    formationStatus: "formed",
    monthsInBusiness: 15,
    monthlyRevenue: 12_000,
    annualRevenue: 144_000,
    monthlyCashFlow: 3_000,
    profitable: true,
    creditBand: "650_699",
    existingMonthlyDebtPayments: 300,
    industry: "Retail bakery",
    state: "CA",
    collateralTypes: [],
    availableCollateralValue: 0,
    outstandingInvoiceValue: 0,
    ownerContributionAvailable: 5_000,
    ownershipAttributes: [],
    demographicsConsent: false,
    certifications: [],
    desiredFundingSpeed: "within_90_days",
    preferredMonthlyPayment: 900,
    personalGuaranteeWilling: true,
    equityWilling: false,
    adverseCreditEvents: [],
    monthsSinceMostRecentAdverseEvent: null,
    canDocumentIncome: true,
    canProvideBankStatements: true,
    revenuePredictability: "moderate",
    hasBusinessPlan: true,
    hasFinancialStatements: true,
    hasTaxReturns: true,
    hasAccountsReceivableAging: false,
    hasCollateralDocumentation: false,
    preferredPaths: [],
    includeHighCostLastResort: false,
    recommendationCount: 5,
  };
}

function emptyWorkspace(
  fundingProfile: FinancingProfileInput | null = profile(),
): FinancingWorkspace {
  return {
    version: 1,
    profile: fundingProfile,
    runs: [],
    savedRecommendations: [],
    alerts: [],
  };
}

function createApp(userId?: string) {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    (req as express.Request & { session: Record<string, unknown> }).session = {
      userId: userId ?? null,
    };
    next();
  });
  registerFundingRoutes(app);
  return app;
}

describe("funding routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getFinancingWorkspace).mockResolvedValue(emptyWorkspace());
    vi.mocked(saveFinancingProfile).mockResolvedValue(emptyWorkspace());
    vi.mocked(saveRecommendationRun).mockImplementation(
      async (_userId, bundle) => ({
        id: "8685aa2f-0386-48ef-9905-9c396e0bcb1e",
        generatedAt: bundle.generatedAt,
        profileFingerprint: bundle.profileFingerprint,
        bundle,
      }),
    );
  });

  it("requires authentication for recommendation generation", async () => {
    const response = await request(createApp())
      .post("/api/funding/recommendations")
      .send({ profile: profile() });

    expect(response.status).toBe(401);
    expect(saveRecommendationRun).not.toHaveBeenCalled();
  });

  it("validates and saves the complete financing profile", async () => {
    const response = await request(createApp("user-1"))
      .put("/api/user/funding-profile")
      .send(profile());

    expect(response.status).toBe(200);
    expect(saveFinancingProfile).toHaveBeenCalledWith("user-1", profile());
  });

  it("rejects incomplete profile data instead of silently coercing it", async () => {
    const response = await request(createApp("user-1"))
      .put("/api/user/funding-profile")
      .send({ fundingAmount: 10_000 });

    expect(response.status).toBe(400);
    expect(response.body.details).toBeDefined();
    expect(saveFinancingProfile).not.toHaveBeenCalled();
  });

  it("generates and persists a deterministic recommendation run", async () => {
    const response = await request(createApp("user-1"))
      .post("/api/funding/recommendations")
      .send({ profile: profile() });

    expect(response.status).toBe(201);
    expect(response.body.data.bundle.recommendations).toHaveLength(5);
    expect(response.body.data.bundle.recommendations[0]).toHaveProperty(
      "scoreMeaning",
      "relative_match_not_approval_probability",
    );
    expect(saveFinancingProfile).toHaveBeenCalled();
    expect(saveRecommendationRun).toHaveBeenCalled();
  });

  it("calculates payment terms supplied by the user", async () => {
    const response = await request(createApp("user-1"))
      .post("/api/funding/calculator")
      .send({
        calculationType: "amortizing",
        principal: 12_000,
        annualPercentageRate: 0,
        termMonths: 12,
      });

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      monthlyPayment: 1_000,
      totalRepayment: 12_000,
    });
  });

  it("creates an educational application package for selected paths", async () => {
    const response = await request(createApp("user-1"))
      .post("/api/funding/application-package")
      .send({
        profile: profile(),
        selectedPaths: ["cdfi_microloan", "sba_backed"],
      });

    expect(response.status).toBe(201);
    expect(response.body.data.selectedPaths).toEqual([
      "cdfi_microloan",
      "sba_backed",
    ]);
    expect(response.body.data.disclaimer).toMatch(/educational/i);
  });

  it("saves only a server-generated recommendation", async () => {
    const generatedResponse = await request(createApp("user-1"))
      .post("/api/funding/recommendations")
      .send({ profile: profile() });
    expect(generatedResponse.status).toBe(201);

    const recommendation =
      generatedResponse.body.data.bundle.recommendations[0];
    vi.mocked(getFinancingWorkspace).mockResolvedValue({
      ...emptyWorkspace(),
      runs: [generatedResponse.body.data],
    });
    vi.mocked(saveFinancingRecommendation).mockResolvedValue({
      id: "36aa04a2-f36d-41d4-9774-a2927786daca",
      pathId: recommendation.pathId,
      recommendation,
      notes: null,
      status: "saved",
      createdAt: "2026-07-29T12:00:00.000Z",
      updatedAt: "2026-07-29T12:00:00.000Z",
    });

    const response = await request(createApp("user-1"))
      .post("/api/user/financing-recommendations")
      .send({
        pathId: recommendation.pathId,
        recommendation: { fitScore: 100 },
      });

    expect(response.status).toBe(201);
    expect(saveFinancingRecommendation).toHaveBeenCalledWith(
      "user-1",
      expect.objectContaining({ pathId: recommendation.pathId }),
      expect.not.objectContaining({
        pathId: expect.anything(),
        recommendation: expect.anything(),
      }),
    );
  });

  it("keeps a local Pro check on the separate provider directory", async () => {
    vi.mocked(getUserById).mockResolvedValue({
      id: "user-1",
      role: "user",
    } as never);

    const response = await request(createApp("user-1")).get(
      "/api/funding/directory",
    );

    expect(response.status).toBe(403);
    expect(response.body.error).toMatch(/pro subscription required/i);
  });
});
