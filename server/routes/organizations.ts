import type { Express, Request, Response } from "express";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { PoolClient } from "pg";
import { pool } from "../db";
import { requireAuth, requireVerifiedEmail } from "../middleware/auth";
import {
  countOrganizationMembers,
  countOrganizationOwners,
  evaluateLimit,
  FREE_PLAN_FEATURES,
  FREE_PLAN_LIMITS,
  getOrganizationEntitlements,
  lockOrganization,
  organizationLimitViolationKind,
} from "../services/organization-entitlements.service";

const createOrganizationSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z.string().trim().regex(/^[a-z0-9-]{3,80}$/).optional(),
});
const addMemberSchema = z.object({
  email: z.string().email(),
  role: z.enum(["owner", "admin", "member", "viewer"]).default("member"),
});
const updateMemberSchema = z.object({
  role: z.enum(["owner", "admin", "member", "viewer"]),
});

function userId(req: Request): string | null {
  return req.session?.userId ?? null;
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70);
}

async function membershipRole(
  user: string,
  organizationId: string,
  client: Pick<PoolClient, "query"> = pool,
): Promise<string | null> {
  const result = await client.query<{ role: string }>(
    `
      SELECT role FROM organization_members
      WHERE organization_id = $1 AND user_id = $2
      LIMIT 1
    `,
    [organizationId, user],
  );
  return result.rows[0]?.role ?? null;
}

/**
 * Run membership mutations in a transaction that holds the organization row
 * lock, so role changes, member limits, and the final-owner rule are evaluated
 * against a state no concurrent request can change underneath them.
 */
async function withOrganizationLock<T>(
  organizationId: string,
  handler: (client: PoolClient) => Promise<T>,
): Promise<T | "organization-not-found"> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    if (!(await lockOrganization(organizationId, client))) {
      await client.query("ROLLBACK");
      return "organization-not-found";
    }
    const result = await handler(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

function requireRole(role: string | null, allowed: string[], res: Response): boolean {
  if (!role || !allowed.includes(role)) {
    res.status(403).json({ error: "Insufficient organization permissions" });
    return false;
  }
  return true;
}

interface HandlerResult {
  status: number;
  body: Record<string, unknown>;
}

const FORBIDDEN: HandlerResult = {
  status: 403,
  body: { error: "Insufficient organization permissions" },
};

function hasRole(role: string | null, allowed: string[]): boolean {
  return role !== null && allowed.includes(role);
}

function send(res: Response, result: HandlerResult | "organization-not-found"): void {
  if (result === "organization-not-found") {
    res.status(404).json({ error: "Organization not found" });
    return;
  }
  res.status(result.status).json(result.body);
}

export function registerOrganizationRoutes(app: Express): void {
  app.get("/api/organizations", requireAuth, async (req: Request, res: Response) => {
    const currentUserId = userId(req)!;
    const result = await pool.query(
      `
        SELECT organization.id, organization.name, organization.slug,
               organization.plan, membership.role,
               organization.created_at,
               COALESCE(entitlement.features, '{}'::jsonb) AS features,
               COALESCE(entitlement.limits, '{}'::jsonb) AS limits
        FROM organization_members AS membership
        JOIN organizations AS organization ON organization.id = membership.organization_id
        LEFT JOIN organization_entitlements AS entitlement
          ON entitlement.organization_id = organization.id
        WHERE membership.user_id = $1
        ORDER BY organization.name ASC
      `,
      [currentUserId],
    );
    res.json({ ok: true, data: { items: result.rows } });
  });

  app.post(
    "/api/organizations",
    requireAuth,
    requireVerifiedEmail,
    async (req: Request, res: Response) => {
      const parsed = createOrganizationSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid organization", details: parsed.error.flatten() });
      }
      const currentUserId = userId(req)!;
      const baseSlug = parsed.data.slug ?? slugify(parsed.data.name);
      const organizationId = randomUUID();
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        let finalSlug = baseSlug;
        for (let attempt = 0; attempt < 20; attempt += 1) {
          const exists = await client.query(`SELECT 1 FROM organizations WHERE slug = $1`, [finalSlug]);
          if (!exists.rowCount) break;
          finalSlug = `${baseSlug}-${attempt + 2}`;
        }
        const inserted = await client.query(
          `
            INSERT INTO organizations (id, name, slug, plan)
            VALUES ($1, $2, $3, 'free')
            RETURNING id, name, slug, plan, created_at
          `,
          [organizationId, parsed.data.name, finalSlug],
        );
        await client.query(
          `
            INSERT INTO organization_members (organization_id, user_id, role)
            VALUES ($1, $2, 'owner')
          `,
          [organizationId, currentUserId],
        );
        await client.query(
          `
            INSERT INTO organization_entitlements (organization_id, plan, features, limits)
            VALUES ($1, 'free', $2::jsonb, $3::jsonb)
          `,
          [
            organizationId,
            JSON.stringify(FREE_PLAN_FEATURES),
            JSON.stringify(FREE_PLAN_LIMITS),
          ],
        );
        await client.query("COMMIT");
        res.status(201).json({
          ok: true,
          data: { organization: { ...inserted.rows[0], role: "owner" } },
        });
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
    },
  );

  app.get("/api/organizations/:organizationId", requireAuth, async (req: Request, res: Response) => {
    const currentUserId = userId(req)!;
    const role = await membershipRole(currentUserId, req.params.organizationId);
    if (!requireRole(role, ["owner", "admin", "member", "viewer"], res)) return;
    const result = await pool.query(
      `
        SELECT organization.id, organization.name, organization.slug,
               organization.plan, organization.created_at,
               $2::text AS role,
               COALESCE(entitlement.features, '{}'::jsonb) AS features,
               COALESCE(entitlement.limits, '{}'::jsonb) AS limits,
               entitlement.effective_at, entitlement.expires_at
        FROM organizations AS organization
        LEFT JOIN organization_entitlements AS entitlement
          ON entitlement.organization_id = organization.id
        WHERE organization.id = $1
        LIMIT 1
      `,
      [req.params.organizationId, role],
    );
    if (!result.rows[0]) return res.status(404).json({ error: "Organization not found" });
    return res.json({ ok: true, data: { organization: result.rows[0] } });
  });

  app.get(
    "/api/organizations/:organizationId/members",
    requireAuth,
    async (req: Request, res: Response) => {
      const currentUserId = userId(req)!;
      const role = await membershipRole(currentUserId, req.params.organizationId);
      if (!requireRole(role, ["owner", "admin", "member", "viewer"], res)) return;
      const result = await pool.query(
        `
          SELECT member.user_id, member.role, member.created_at,
                 account.username, account.email, account.email_verified
          FROM organization_members AS member
          JOIN users AS account ON account.id = member.user_id
          WHERE member.organization_id = $1
          ORDER BY
            CASE member.role WHEN 'owner' THEN 1 WHEN 'admin' THEN 2 WHEN 'member' THEN 3 ELSE 4 END,
            account.username
        `,
        [req.params.organizationId],
      );
      return res.json({ ok: true, data: { items: result.rows } });
    },
  );

  app.post(
    "/api/organizations/:organizationId/members",
    requireAuth,
    requireVerifiedEmail,
    async (req: Request, res: Response) => {
      const currentUserId = userId(req)!;
      const organizationId = req.params.organizationId;
      const parsed = addMemberSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid member", details: parsed.error.flatten() });
      }

      let outcome: HandlerResult | "organization-not-found";
      try {
        outcome = await withOrganizationLock<HandlerResult>(
          organizationId,
          async (client) => {
          const actorRole = await membershipRole(currentUserId, organizationId, client);
          if (!hasRole(actorRole, ["owner", "admin"])) return FORBIDDEN;
          if (parsed.data.role === "owner" && actorRole !== "owner") {
            return { status: 403, body: { error: "Only an owner may add another owner" } };
          }

          const target = await client.query<{ id: string }>(
            `SELECT id FROM users WHERE lower(email) = lower($1) LIMIT 1`,
            [parsed.data.email],
          );
          const targetUserId = target.rows[0]?.id;
          if (!targetUserId) {
            return {
              status: 404,
              body: {
                error:
                  "User not found. Organization invitations require a registered, verified account.",
              },
            };
          }

          const existingRole = await membershipRole(targetUserId, organizationId, client);
          if (!existingRole) {
            const entitlements = await getOrganizationEntitlements(organizationId, client);
            const members = await countOrganizationMembers(organizationId, client);
            const decision = evaluateLimit(members, entitlements.limits.members);
            if (!decision.allowed) {
              return {
                status: 409,
                body: {
                  error: `The ${entitlements.plan} plan allows ${decision.limit} organization members.`,
                  limit: decision.limit,
                  used: decision.used,
                },
              };
            }
          }

          const result = await client.query(
            `
              INSERT INTO organization_members (organization_id, user_id, role)
              VALUES ($1, $2, $3)
              ON CONFLICT (organization_id, user_id)
              DO UPDATE SET role = EXCLUDED.role
              RETURNING organization_id, user_id, role, created_at
            `,
            [organizationId, targetUserId, parsed.data.role],
          );
            return {
              status: 201,
              body: { ok: true, data: { member: result.rows[0] } },
            };
          },
        );
      } catch (error) {
        if (organizationLimitViolationKind(error) !== "members") throw error;
        const entitlements = await getOrganizationEntitlements(organizationId);
        const used = await countOrganizationMembers(organizationId);
        return res.status(409).json({
          error: `The ${entitlements.plan} plan allows ${entitlements.limits.members} organization members.`,
          limit: entitlements.limits.members,
          used,
        });
      }

      return send(res, outcome);
    },
  );

  app.patch(
    "/api/organizations/:organizationId/members/:memberUserId",
    requireAuth,
    requireVerifiedEmail,
    async (req: Request, res: Response) => {
      const currentUserId = userId(req)!;
      const { organizationId, memberUserId } = req.params;
      const parsed = updateMemberSchema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: "Invalid role" });

      const outcome = await withOrganizationLock<HandlerResult>(
        organizationId,
        async (client) => {
          const actorRole = await membershipRole(currentUserId, organizationId, client);
          if (!hasRole(actorRole, ["owner", "admin"])) return FORBIDDEN;
          if (parsed.data.role === "owner" && actorRole !== "owner") {
            return { status: 403, body: { error: "Only an owner may assign ownership" } };
          }
          const targetRole = await membershipRole(memberUserId, organizationId, client);
          if (!targetRole) {
            return { status: 404, body: { error: "Organization member not found" } };
          }
          if (targetRole === "owner" && actorRole !== "owner") {
            return { status: 403, body: { error: "Only an owner may modify another owner" } };
          }
          if (targetRole === "owner" && parsed.data.role !== "owner") {
            const owners = await countOrganizationOwners(organizationId, client);
            if (owners <= 1) {
              return {
                status: 409,
                body: { error: "The final organization owner cannot be demoted" },
              };
            }
          }

          const result = await client.query(
            `
              UPDATE organization_members
              SET role = $3
              WHERE organization_id = $1 AND user_id = $2
              RETURNING organization_id, user_id, role, created_at
            `,
            [organizationId, memberUserId, parsed.data.role],
          );
          if (!result.rows[0]) {
            return { status: 404, body: { error: "Organization member not found" } };
          }
          return { status: 200, body: { ok: true, data: { member: result.rows[0] } } };
        },
      );

      return send(res, outcome);
    },
  );

  app.delete(
    "/api/organizations/:organizationId/members/:memberUserId",
    requireAuth,
    requireVerifiedEmail,
    async (req: Request, res: Response) => {
      const currentUserId = userId(req)!;
      const { organizationId, memberUserId } = req.params;

      const outcome = await withOrganizationLock<HandlerResult>(
        organizationId,
        async (client) => {
          const actorRole = await membershipRole(currentUserId, organizationId, client);
          if (!hasRole(actorRole, ["owner", "admin"])) return FORBIDDEN;
          const targetRole = await membershipRole(memberUserId, organizationId, client);
          if (!targetRole) {
            return { status: 404, body: { error: "Organization member not found" } };
          }
          if (targetRole === "owner") {
            if (actorRole !== "owner") {
              return { status: 403, body: { error: "Only an owner may remove another owner" } };
            }
            const owners = await countOrganizationOwners(organizationId, client);
            if (owners <= 1) {
              return {
                status: 409,
                body: { error: "The final organization owner cannot be removed" },
              };
            }
          }
          await client.query(
            `DELETE FROM organization_members WHERE organization_id = $1 AND user_id = $2`,
            [organizationId, memberUserId],
          );
          return { status: 200, body: { ok: true, data: { removedUserId: memberUserId } } };
        },
      );

      return send(res, outcome);
    },
  );

  app.post(
    "/api/organizations/:organizationId/transfer-ownership",
    requireAuth,
    requireVerifiedEmail,
    async (req: Request, res: Response) => {
      const currentUserId = userId(req)!;
      const organizationId = req.params.organizationId;
      const targetUserId = typeof req.body?.userId === "string" ? req.body.userId : "";
      if (!targetUserId || targetUserId === currentUserId) {
        return res.status(400).json({ error: "A different organization member is required" });
      }

      const outcome = await withOrganizationLock<HandlerResult>(
        organizationId,
        async (client) => {
          const actorRole = await membershipRole(currentUserId, organizationId, client);
          if (!hasRole(actorRole, ["owner"])) return FORBIDDEN;
          const targetRole = await membershipRole(targetUserId, organizationId, client);
          if (!targetRole) {
            return { status: 404, body: { error: "Target organization member not found" } };
          }
          await client.query(
            `UPDATE organization_members SET role = 'owner' WHERE organization_id = $1 AND user_id = $2`,
            [organizationId, targetUserId],
          );
          await client.query(
            `UPDATE organization_members SET role = 'admin' WHERE organization_id = $1 AND user_id = $2`,
            [organizationId, currentUserId],
          );
          return { status: 200, body: { ok: true, data: { ownerUserId: targetUserId } } };
        },
      );

      return send(res, outcome);
    },
  );
}
