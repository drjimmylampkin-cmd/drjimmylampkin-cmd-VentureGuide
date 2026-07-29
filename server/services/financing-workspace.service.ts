import { randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import { pool } from "../db";
import {
  financingProfileSchema,
  type FinancingAlert,
  type FinancingPathId,
  type FinancingProfileInput,
  type FinancingRecommendation,
  type FinancingRecommendationBundle,
  type FinancingRecommendationRun,
  type FinancingWorkspace,
  type SavedFinancingRecommendation,
} from "@shared/financing";

const MAX_RUNS = 10;
const MAX_SAVED_RECOMMENDATIONS = 50;
const MAX_ALERTS = 50;

const FINANCING_PATHS = new Set<FinancingPathId>([
  "owner_bootstrap",
  "grants_non_dilutive",
  "cdfi_microloan",
  "sba_backed",
  "bank_credit_union",
  "business_line_of_credit",
  "equipment_invoice_financing",
  "revenue_based",
  "crowdfunding_equity",
  "high_cost_short_term",
]);

export class FinancingWorkspaceError extends Error {
  constructor(
    message: string,
    readonly statusCode: 400 | 404 = 400,
  ) {
    super(message);
    this.name = "FinancingWorkspaceError";
  }
}

function emptyWorkspace(): FinancingWorkspace {
  return {
    version: 1,
    profile: null,
    runs: [],
    savedRecommendations: [],
    alerts: [],
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validDate(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

function normalizeRun(value: unknown): FinancingRecommendationRun | null {
  if (!isRecord(value) || !isRecord(value.bundle)) return null;
  if (
    typeof value.id !== "string" ||
    !validDate(value.generatedAt) ||
    typeof value.profileFingerprint !== "string" ||
    !Array.isArray(value.bundle.recommendations)
  ) {
    return null;
  }
  return value as unknown as FinancingRecommendationRun;
}

function normalizeSaved(
  value: unknown,
): SavedFinancingRecommendation | null {
  if (!isRecord(value) || !isRecord(value.recommendation)) return null;
  if (
    typeof value.id !== "string" ||
    typeof value.pathId !== "string" ||
    !FINANCING_PATHS.has(value.pathId as FinancingPathId) ||
    !validDate(value.createdAt) ||
    !validDate(value.updatedAt) ||
    !["saved", "preparing", "applied", "closed"].includes(
      String(value.status),
    )
  ) {
    return null;
  }
  return value as unknown as SavedFinancingRecommendation;
}

function normalizeAlert(value: unknown): FinancingAlert | null {
  if (!isRecord(value)) return null;
  if (
    typeof value.id !== "string" ||
    typeof value.title !== "string" ||
    !validDate(value.dueAt) ||
    !validDate(value.createdAt) ||
    !validDate(value.updatedAt) ||
    !["active", "completed", "dismissed"].includes(String(value.status))
  ) {
    return null;
  }
  return value as unknown as FinancingAlert;
}

function normalizeWorkspace(value: unknown): FinancingWorkspace {
  if (!isRecord(value) || value.version !== 1) return emptyWorkspace();

  const profileResult = financingProfileSchema.safeParse(value.profile);
  return {
    version: 1,
    profile: profileResult.success ? profileResult.data : null,
    runs: Array.isArray(value.runs)
      ? value.runs
          .map(normalizeRun)
          .filter((run): run is FinancingRecommendationRun => run !== null)
          .slice(0, MAX_RUNS)
      : [],
    savedRecommendations: Array.isArray(value.savedRecommendations)
      ? value.savedRecommendations
          .map(normalizeSaved)
          .filter(
            (item): item is SavedFinancingRecommendation => item !== null,
          )
          .slice(0, MAX_SAVED_RECOMMENDATIONS)
      : [],
    alerts: Array.isArray(value.alerts)
      ? value.alerts
          .map(normalizeAlert)
          .filter((alert): alert is FinancingAlert => alert !== null)
          .slice(0, MAX_ALERTS)
      : [],
  };
}

function profileDataFrom(value: unknown): Record<string, unknown> {
  return isRecord(value) ? value : {};
}

async function selectProfileData(
  client: PoolClient,
  userId: string,
  forUpdate: boolean,
): Promise<Record<string, unknown> | null> {
  const result = await client.query<{ profile_data: unknown }>(
    `SELECT profile_data
       FROM funding_profiles
      WHERE user_id = $1
      ${forUpdate ? "FOR UPDATE" : ""}`,
    [userId],
  );
  if (result.rowCount === 0) return null;
  return profileDataFrom(result.rows[0]?.profile_data);
}

async function ensureProfileRow(
  client: PoolClient,
  userId: string,
): Promise<Record<string, unknown>> {
  const existing = await selectProfileData(client, userId, true);
  if (existing) return existing;

  await client.query(
    `INSERT INTO funding_profiles
       (user_id, preferred_categories, profile_data, created_at, updated_at)
     VALUES ($1, '[]'::jsonb, '{}'::jsonb, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
     ON CONFLICT (user_id) DO NOTHING`,
    [userId],
  );
  return (await selectProfileData(client, userId, true)) ?? {};
}

async function writeWorkspace(
  client: PoolClient,
  userId: string,
  rootData: Record<string, unknown>,
  workspace: FinancingWorkspace,
): Promise<void> {
  const profile = workspace.profile;
  await client.query(
    `UPDATE funding_profiles
        SET profile_data = $2::jsonb,
            business_stage = COALESCE($3, business_stage),
            monthly_revenue = COALESCE($4, monthly_revenue),
            credit_score_range = COALESCE($5, credit_score_range),
            funding_need = COALESCE($6, funding_need),
            preferred_categories = COALESCE($7::jsonb, preferred_categories),
            updated_at = CURRENT_TIMESTAMP
      WHERE user_id = $1`,
    [
      userId,
      JSON.stringify({ ...rootData, financingWorkspace: workspace }),
      profile?.businessStage ?? null,
      profile?.monthlyRevenue ?? null,
      profile?.creditBand ?? null,
      profile?.fundingAmount ?? null,
      profile ? JSON.stringify(profile.preferredPaths) : null,
    ],
  );
}

async function mutateWorkspace<T>(
  userId: string,
  mutation: (
    workspace: FinancingWorkspace,
  ) => { workspace: FinancingWorkspace; result: T },
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const rootData = await ensureProfileRow(client, userId);
    const workspace = normalizeWorkspace(rootData.financingWorkspace);
    const updated = mutation(workspace);
    await writeWorkspace(client, userId, rootData, updated.workspace);
    await client.query("COMMIT");
    return updated.result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function getFinancingWorkspace(
  userId: string,
): Promise<FinancingWorkspace> {
  const client = await pool.connect();
  try {
    const rootData = await selectProfileData(client, userId, false);
    return normalizeWorkspace(rootData?.financingWorkspace);
  } finally {
    client.release();
  }
}

export async function saveFinancingProfile(
  userId: string,
  profile: FinancingProfileInput,
): Promise<FinancingWorkspace> {
  return mutateWorkspace(userId, (workspace) => {
    const updated: FinancingWorkspace = { ...workspace, profile };
    return { workspace: updated, result: updated };
  });
}

export async function saveRecommendationRun(
  userId: string,
  bundle: FinancingRecommendationBundle,
): Promise<FinancingRecommendationRun> {
  const run: FinancingRecommendationRun = {
    id: randomUUID(),
    generatedAt: bundle.generatedAt,
    profileFingerprint: bundle.profileFingerprint,
    bundle,
  };
  return mutateWorkspace(userId, (workspace) => ({
    workspace: {
      ...workspace,
      runs: [run, ...workspace.runs].slice(0, MAX_RUNS),
    },
    result: run,
  }));
}

export async function saveFinancingRecommendation(
  userId: string,
  recommendation: FinancingRecommendation,
  options: {
    notes?: string | null;
    status?: SavedFinancingRecommendation["status"];
  } = {},
): Promise<SavedFinancingRecommendation> {
  const now = new Date().toISOString();
  return mutateWorkspace(userId, (workspace) => {
    const existing = workspace.savedRecommendations.find(
      (item) => item.pathId === recommendation.pathId,
    );
    const saved: SavedFinancingRecommendation = {
      id: existing?.id ?? randomUUID(),
      pathId: recommendation.pathId,
      recommendation,
      notes:
        options.notes === undefined
          ? (existing?.notes ?? null)
          : options.notes,
      status: options.status ?? existing?.status ?? "saved",
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    return {
      workspace: {
        ...workspace,
        savedRecommendations: [
          saved,
          ...workspace.savedRecommendations.filter(
            (item) => item.pathId !== recommendation.pathId,
          ),
        ].slice(0, MAX_SAVED_RECOMMENDATIONS),
      },
      result: saved,
    };
  });
}

export async function updateSavedFinancingRecommendation(
  userId: string,
  id: string,
  updates: {
    notes?: string | null;
    status?: SavedFinancingRecommendation["status"];
  },
): Promise<SavedFinancingRecommendation> {
  return mutateWorkspace(userId, (workspace) => {
    const index = workspace.savedRecommendations.findIndex(
      (item) => item.id === id,
    );
    if (index < 0) {
      throw new FinancingWorkspaceError(
        "Saved financing recommendation not found",
        404,
      );
    }
    const current = workspace.savedRecommendations[index];
    const saved: SavedFinancingRecommendation = {
      ...current,
      notes: updates.notes === undefined ? current.notes : updates.notes,
      status: updates.status ?? current.status,
      updatedAt: new Date().toISOString(),
    };
    const savedRecommendations = [...workspace.savedRecommendations];
    savedRecommendations[index] = saved;
    return {
      workspace: { ...workspace, savedRecommendations },
      result: saved,
    };
  });
}

export async function deleteSavedFinancingRecommendation(
  userId: string,
  id: string,
): Promise<void> {
  return mutateWorkspace(userId, (workspace) => {
    if (!workspace.savedRecommendations.some((item) => item.id === id)) {
      throw new FinancingWorkspaceError(
        "Saved financing recommendation not found",
        404,
      );
    }
    return {
      workspace: {
        ...workspace,
        savedRecommendations: workspace.savedRecommendations.filter(
          (item) => item.id !== id,
        ),
        alerts: workspace.alerts.filter(
          (alert) => alert.savedRecommendationId !== id,
        ),
      },
      result: undefined,
    };
  });
}

export async function createFinancingAlert(
  userId: string,
  input: {
    savedRecommendationId?: string | null;
    title: string;
    dueAt: string;
  },
): Promise<FinancingAlert> {
  return mutateWorkspace(userId, (workspace) => {
    if (
      input.savedRecommendationId &&
      !workspace.savedRecommendations.some(
        (item) => item.id === input.savedRecommendationId,
      )
    ) {
      throw new FinancingWorkspaceError(
        "Saved financing recommendation not found",
        404,
      );
    }
    const now = new Date().toISOString();
    const alert: FinancingAlert = {
      id: randomUUID(),
      savedRecommendationId: input.savedRecommendationId ?? null,
      title: input.title,
      dueAt: input.dueAt,
      status: "active",
      createdAt: now,
      updatedAt: now,
    };
    return {
      workspace: {
        ...workspace,
        alerts: [alert, ...workspace.alerts].slice(0, MAX_ALERTS),
      },
      result: alert,
    };
  });
}

export async function updateFinancingAlert(
  userId: string,
  id: string,
  updates: {
    title?: string;
    dueAt?: string;
    status?: FinancingAlert["status"];
  },
): Promise<FinancingAlert> {
  return mutateWorkspace(userId, (workspace) => {
    const index = workspace.alerts.findIndex((alert) => alert.id === id);
    if (index < 0) {
      throw new FinancingWorkspaceError("Financing alert not found", 404);
    }
    const current = workspace.alerts[index];
    const alert: FinancingAlert = {
      ...current,
      title: updates.title ?? current.title,
      dueAt: updates.dueAt ?? current.dueAt,
      status: updates.status ?? current.status,
      updatedAt: new Date().toISOString(),
    };
    const alerts = [...workspace.alerts];
    alerts[index] = alert;
    return { workspace: { ...workspace, alerts }, result: alert };
  });
}

export async function deleteFinancingAlert(
  userId: string,
  id: string,
): Promise<void> {
  return mutateWorkspace(userId, (workspace) => {
    if (!workspace.alerts.some((alert) => alert.id === id)) {
      throw new FinancingWorkspaceError("Financing alert not found", 404);
    }
    return {
      workspace: {
        ...workspace,
        alerts: workspace.alerts.filter((alert) => alert.id !== id),
      },
      result: undefined,
    };
  });
}
