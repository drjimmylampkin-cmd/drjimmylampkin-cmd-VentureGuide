import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FinancingProfileInput } from "@shared/financing";
import { generateFinancingRecommendations } from "../server/engines/funding/funding-recommendation-engine";

const database = vi.hoisted(() => ({
  profileData: null as Record<string, unknown> | null,
  statements: [] as string[],
}));

vi.mock("../server/db", () => ({
  pool: {
    connect: vi.fn(async () => ({
      query: vi.fn(async (statement: string, parameters?: unknown[]) => {
        const normalized = statement.replace(/\s+/g, " ").trim();
        database.statements.push(normalized);
        if (normalized.startsWith("SELECT profile_data")) {
          return database.profileData === null
            ? { rowCount: 0, rows: [] }
            : {
                rowCount: 1,
                rows: [{ profile_data: database.profileData }],
              };
        }
        if (normalized.startsWith("INSERT INTO funding_profiles")) {
          database.profileData ??= {};
          return { rowCount: 1, rows: [] };
        }
        if (normalized.startsWith("UPDATE funding_profiles")) {
          database.profileData = JSON.parse(String(parameters?.[1]));
          return { rowCount: 1, rows: [] };
        }
        return { rowCount: 0, rows: [] };
      }),
      release: vi.fn(),
    })),
  },
}));

import {
  createFinancingAlert,
  FinancingWorkspaceError,
  getFinancingWorkspace,
  saveFinancingProfile,
  saveFinancingRecommendation,
  saveRecommendationRun,
} from "../server/services/financing-workspace.service";

function profile(
  overrides: Partial<FinancingProfileInput> = {},
): FinancingProfileInput {
  return {
    fundingAmount: 20_000,
    intendedUse: "working_capital",
    intendedUseDetails:
      "Purchase inventory and preserve two months of operating reserves.",
    businessStage: "early_revenue",
    formationStatus: "formed",
    monthsInBusiness: 14,
    monthlyRevenue: 10_000,
    annualRevenue: 120_000,
    monthlyCashFlow: 2_500,
    profitable: true,
    creditBand: "650_699",
    existingMonthlyDebtPayments: 250,
    industry: "Retail",
    state: "CA",
    collateralTypes: [],
    availableCollateralValue: 0,
    outstandingInvoiceValue: 0,
    ownerContributionAvailable: 2_000,
    ownershipAttributes: [],
    demographicsConsent: false,
    certifications: [],
    desiredFundingSpeed: "within_90_days",
    preferredMonthlyPayment: 700,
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
    ...overrides,
  };
}

describe("financing workspace persistence", () => {
  beforeEach(() => {
    database.profileData = { unrelatedPreference: { retained: true } };
    database.statements = [];
  });

  it("stores a versioned workspace and preserves unrelated profile data", async () => {
    await saveFinancingProfile("user-1", profile());

    expect(database.profileData?.unrelatedPreference).toEqual({
      retained: true,
    });
    expect(
      (database.profileData?.financingWorkspace as { version?: number })
        .version,
    ).toBe(1);
    expect(database.statements.some((sql) => sql === "BEGIN")).toBe(true);
    expect(database.statements.some((sql) => sql.includes("FOR UPDATE"))).toBe(
      true,
    );
    expect(database.statements.some((sql) => sql === "COMMIT")).toBe(true);
  });

  it("retains only the ten newest recommendation runs", async () => {
    await saveFinancingProfile("user-1", profile());
    for (let index = 0; index < 12; index += 1) {
      const bundle = generateFinancingRecommendations(
        profile({ fundingAmount: 20_000 + index }),
        { now: new Date(Date.UTC(2026, 6, 1 + index)) },
      );
      await saveRecommendationRun("user-1", bundle);
    }

    const workspace = await getFinancingWorkspace("user-1");
    expect(workspace.runs).toHaveLength(10);
    expect(workspace.runs[0]?.bundle.recommendations.length).toBe(5);
    expect(workspace.runs[0]?.profileFingerprint).not.toBe(
      workspace.runs[9]?.profileFingerprint,
    );
  });

  it("upserts one saved record per financing path", async () => {
    await saveFinancingProfile("user-1", profile());
    const recommendation =
      generateFinancingRecommendations(profile()).recommendations[0];
    const first = await saveFinancingRecommendation(
      "user-1",
      recommendation,
      { notes: "First note" },
    );
    const second = await saveFinancingRecommendation(
      "user-1",
      recommendation,
      { notes: "Updated note", status: "preparing" },
    );

    const workspace = await getFinancingWorkspace("user-1");
    expect(second.id).toBe(first.id);
    expect(workspace.savedRecommendations).toHaveLength(1);
    expect(workspace.savedRecommendations[0]).toMatchObject({
      notes: "Updated note",
      status: "preparing",
    });
  });

  it("refuses to attach an alert to an unknown saved recommendation", async () => {
    await saveFinancingProfile("user-1", profile());

    await expect(
      createFinancingAlert("user-1", {
        savedRecommendationId: "4e609144-c6d6-43e9-954e-d85a065b4e72",
        title: "Follow up",
        dueAt: "2026-08-01T12:00:00.000Z",
      }),
    ).rejects.toBeInstanceOf(FinancingWorkspaceError);
    expect(database.statements.some((sql) => sql === "ROLLBACK")).toBe(true);
  });
});
