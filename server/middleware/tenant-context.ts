import type { NextFunction, Request, Response } from "express";
import { pool } from "../db";

export type MembershipRole = "owner" | "admin" | "member" | "viewer";

export interface TenantContext {
  scope: "personal" | "organization";
  userId: string;
  organizationId: string | null;
  organizationName?: string;
  membershipRole: MembershipRole | "personal";
  plan?: string;
  features?: Record<string, unknown>;
  limits?: Record<string, unknown>;
}

declare global {
  namespace Express {
    interface Request {
      tenantContext?: TenantContext;
    }
  }
}

function sessionUserId(req: Request): string | null {
  return req.session?.userId ?? null;
}

export async function resolveTenantContext(
  req: Request,
  options: { write?: boolean } = {},
): Promise<TenantContext> {
  const userId = sessionUserId(req);
  if (!userId) {
    const error = new Error("Authentication required") as Error & { status?: number };
    error.status = 401;
    throw error;
  }

  const rawHeader = req.headers["x-organization-id"];
  const organizationId = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;
  if (!organizationId) {
    return {
      scope: "personal",
      userId,
      organizationId: null,
      membershipRole: "personal",
    };
  }

  const result = await pool.query<{
    organization_id: string;
    organization_name: string;
    membership_role: MembershipRole;
    plan: string;
    features: Record<string, unknown> | null;
    limits: Record<string, unknown> | null;
  }>(
    `
      SELECT
        organization.id AS organization_id,
        organization.name AS organization_name,
        membership.role AS membership_role,
        COALESCE(entitlement.plan, organization.plan, 'free') AS plan,
        entitlement.features,
        entitlement.limits
      FROM organization_members AS membership
      JOIN organizations AS organization ON organization.id = membership.organization_id
      LEFT JOIN organization_entitlements AS entitlement
        ON entitlement.organization_id = organization.id
      WHERE membership.user_id = $1 AND organization.id = $2
      LIMIT 1
    `,
    [userId, organizationId],
  );
  const row = result.rows[0];
  if (!row) {
    const error = new Error("Organization membership is required") as Error & { status?: number };
    error.status = 403;
    throw error;
  }

  if (options.write && !["owner", "admin", "member"].includes(row.membership_role)) {
    const error = new Error("Organization write permission is required") as Error & { status?: number };
    error.status = 403;
    throw error;
  }

  return {
    scope: "organization",
    userId,
    organizationId: row.organization_id,
    organizationName: row.organization_name,
    membershipRole: row.membership_role,
    plan: row.plan,
    features: row.features ?? {},
    limits: row.limits ?? {},
  };
}

export function requireTenantContext(options: { write?: boolean } = {}) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      req.tenantContext = await resolveTenantContext(req, options);
      next();
    } catch (error) {
      const status =
        error && typeof error === "object" && "status" in error
          ? Number((error as { status?: unknown }).status)
          : 500;
      if (status === 401 || status === 403) {
        res.status(status).json({ error: error instanceof Error ? error.message : "Access denied" });
        return;
      }
      next(error);
    }
  };
}

export function requireOrganizationRole(allowed: readonly MembershipRole[]) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const context = req.tenantContext ?? (await resolveTenantContext(req));
      req.tenantContext = context;
      if (
        context.scope !== "organization" ||
        context.membershipRole === "personal" ||
        !allowed.includes(context.membershipRole)
      ) {
        res.status(403).json({ error: "Insufficient organization permissions" });
        return;
      }
      next();
    } catch (error) {
      next(error);
    }
  };
}
