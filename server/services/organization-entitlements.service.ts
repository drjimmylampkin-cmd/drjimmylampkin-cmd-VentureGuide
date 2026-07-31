import type { PoolClient } from "pg";
import { pool } from "../db";

export interface OrganizationEntitlements {
  plan: string;
  features: Record<string, boolean>;
  limits: OrganizationLimits;
}

export interface OrganizationLimits {
  members: number;
  businessPlans: number;
}

/**
 * Applied when an organization has no entitlement row yet. Free-plan values are
 * intentionally conservative so a missing row can never grant more than a paid
 * plan would.
 */
export const FREE_PLAN_LIMITS: OrganizationLimits = {
  members: 3,
  businessPlans: 10,
};

export const FREE_PLAN_FEATURES: Record<string, boolean> = {
  collaboration: true,
  liveFilings: false,
  productionMl: false,
};

interface EntitlementRow {
  plan: string;
  features: Record<string, unknown> | null;
  limits: Record<string, unknown> | null;
}

function readLimit(
  limits: Record<string, unknown> | null,
  key: keyof OrganizationLimits,
): number {
  const configured = limits?.[key];
  if (typeof configured === "number" && Number.isFinite(configured)) {
    return Math.max(0, Math.floor(configured));
  }
  return FREE_PLAN_LIMITS[key];
}

function readFeatures(
  features: Record<string, unknown> | null,
): Record<string, boolean> {
  if (!features) return { ...FREE_PLAN_FEATURES };
  const resolved: Record<string, boolean> = { ...FREE_PLAN_FEATURES };
  for (const [key, value] of Object.entries(features)) {
    resolved[key] = value === true;
  }
  return resolved;
}

/**
 * Resolve the effective entitlements for an organization. Expired entitlement
 * rows fall back to free-plan values so a lapsed subscription cannot keep
 * paid-tier limits.
 */
export async function getOrganizationEntitlements(
  organizationId: string,
  client: Pick<PoolClient, "query"> = pool,
): Promise<OrganizationEntitlements> {
  const result = await client.query<EntitlementRow>(
    `
      SELECT plan, features, limits
      FROM organization_entitlements
      WHERE organization_id = $1
        AND effective_at <= now()
        AND (expires_at IS NULL OR expires_at > now())
      LIMIT 1
    `,
    [organizationId],
  );

  const row = result.rows[0];
  if (!row) {
    return {
      plan: "free",
      features: { ...FREE_PLAN_FEATURES },
      limits: { ...FREE_PLAN_LIMITS },
    };
  }

  return {
    plan: row.plan,
    features: readFeatures(row.features),
    limits: {
      members: readLimit(row.limits, "members"),
      businessPlans: readLimit(row.limits, "businessPlans"),
    },
  };
}

export interface LimitDecision {
  allowed: boolean;
  limit: number;
  used: number;
}

/**
 * Compare a counted usage value against an entitlement limit. Kept separate
 * from the counting queries so callers can count inside their own transaction.
 */
export function evaluateLimit(used: number, limit: number): LimitDecision {
  return { allowed: used < limit, limit, used };
}

export type OrganizationLimitKind = "members" | "businessPlans";

const LIMIT_ERROR_MARKERS: Record<OrganizationLimitKind, string> = {
  members: "organization_members_limit_reached",
  businessPlans: "organization_business_plans_limit_reached",
};

/**
 * Translate the database trigger's stable error marker without treating other
 * PostgreSQL failures as entitlement conflicts.
 */
export function organizationLimitViolationKind(
  error: unknown,
): OrganizationLimitKind | null {
  const candidate = error as { code?: unknown; message?: unknown };
  if (candidate.code !== "P0001" || typeof candidate.message !== "string") {
    return null;
  }
  for (const [kind, marker] of Object.entries(LIMIT_ERROR_MARKERS)) {
    if (candidate.message.includes(marker)) {
      return kind as OrganizationLimitKind;
    }
  }
  return null;
}

/**
 * Serialize membership and ownership changes for one organization. Aggregates
 * cannot be locked directly in PostgreSQL, so the organization row is the
 * mutex for member counting, role changes, and ownership transfers.
 */
export async function lockOrganization(
  organizationId: string,
  client: Pick<PoolClient, "query">,
): Promise<boolean> {
  const result = await client.query(
    `SELECT 1 FROM organizations WHERE id = $1 FOR UPDATE`,
    [organizationId],
  );
  return result.rowCount === 1;
}

export async function countOrganizationMembers(
  organizationId: string,
  client: Pick<PoolClient, "query"> = pool,
): Promise<number> {
  const result = await client.query<{ value: number }>(
    `SELECT count(*)::int AS value FROM organization_members WHERE organization_id = $1`,
    [organizationId],
  );
  return Number(result.rows[0]?.value ?? 0);
}

export async function countOrganizationOwners(
  organizationId: string,
  client: Pick<PoolClient, "query"> = pool,
): Promise<number> {
  const result = await client.query<{ value: number }>(
    `
      SELECT count(*)::int AS value
      FROM organization_members
      WHERE organization_id = $1 AND role = 'owner'
    `,
    [organizationId],
  );
  return Number(result.rows[0]?.value ?? 0);
}

export async function countOrganizationBusinessPlans(
  organizationId: string,
  client: Pick<PoolClient, "query"> = pool,
): Promise<number> {
  const result = await client.query<{ value: number }>(
    `SELECT count(*)::int AS value FROM business_plans WHERE organization_id = $1`,
    [organizationId],
  );
  return Number(result.rows[0]?.value ?? 0);
}

