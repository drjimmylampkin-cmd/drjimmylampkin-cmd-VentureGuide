import type { Express, Request, Response } from "express";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { pool } from "../db";
import { requireAuth, requireVerifiedEmail } from "../middleware/auth";
import {
  organizationLimitMessage,
  organizationLimitViolation,
} from "../services/organization-entitlement-limits";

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

async function membershipRole(user: string, organizationId: string): Promise<string | null> {
  const result = await pool.query<{ role: string }>(
    `
      SELECT role FROM organization_members
      WHERE organization_id = $1 AND user_id = $2
      LIMIT 1
    `,
    [organizationId, user],
  );
  return result.rows[0]?.role ?? null;
}

function requireRole(role: string | null, allowed: string[], res: Response): boolean {
  if (!role || !allowed.includes(role)) {
    res.status(403).json({ error: "Insufficient organization permissions" });
    return false;
  }
  return true;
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
            JSON.stringify({ collaboration: true, liveFilings: false, productionMl: false }),
            JSON.stringify({ members: 3, businessPlans: 10 }),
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
      const actorRole = await membershipRole(currentUserId, req.params.organizationId);
      if (!requireRole(actorRole, ["owner", "admin"], res)) return;
      const parsed = addMemberSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid member", details: parsed.error.flatten() });
      }
      if (parsed.data.role === "owner" && actorRole !== "owner") {
        return res.status(403).json({ error: "Only an owner may add another owner" });
      }
      const target = await pool.query<{ id: string }>(
        `SELECT id FROM users WHERE lower(email) = lower($1) LIMIT 1`,
        [parsed.data.email],
      );
      if (!target.rows[0]) {
        return res.status(404).json({
          error: "User not found. Organization invitations require a registered, verified account.",
        });
      }
      try {
        const result = await pool.query(
          `
            INSERT INTO organization_members (organization_id, user_id, role)
            VALUES ($1, $2, $3)
            ON CONFLICT (organization_id, user_id)
            DO UPDATE SET role = EXCLUDED.role
            RETURNING organization_id, user_id, role, created_at
          `,
          [req.params.organizationId, target.rows[0].id, parsed.data.role],
        );
        return res.status(201).json({ ok: true, data: { member: result.rows[0] } });
      } catch (error) {
        const violation = organizationLimitViolation(error);
        if (violation === "members") {
          return res.status(409).json({
            error: organizationLimitMessage(violation),
            code: "ENTITLEMENT_LIMIT_REACHED",
          });
        }
        throw error;
      }
    },
  );

  app.patch(
    "/api/organizations/:organizationId/members/:memberUserId",
    requireAuth,
    requireVerifiedEmail,
    async (req: Request, res: Response) => {
      const currentUserId = userId(req)!;
      const actorRole = await membershipRole(currentUserId, req.params.organizationId);
      if (!requireRole(actorRole, ["owner", "admin"], res)) return;
      const parsed = updateMemberSchema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: "Invalid role" });
      if (parsed.data.role === "owner" && actorRole !== "owner") {
        return res.status(403).json({ error: "Only an owner may assign ownership" });
      }
      const targetRole = await membershipRole(req.params.memberUserId, req.params.organizationId);
      if (targetRole === "owner" && actorRole !== "owner") {
        return res.status(403).json({ error: "Only an owner may modify another owner" });
      }
      const result = await pool.query(
        `
          UPDATE organization_members
          SET role = $3
          WHERE organization_id = $1 AND user_id = $2
          RETURNING organization_id, user_id, role, created_at
        `,
        [req.params.organizationId, req.params.memberUserId, parsed.data.role],
      );
      if (!result.rows[0]) return res.status(404).json({ error: "Organization member not found" });
      return res.json({ ok: true, data: { member: result.rows[0] } });
    },
  );

  app.delete(
    "/api/organizations/:organizationId/members/:memberUserId",
    requireAuth,
    requireVerifiedEmail,
    async (req: Request, res: Response) => {
      const currentUserId = userId(req)!;
      const actorRole = await membershipRole(currentUserId, req.params.organizationId);
      if (!requireRole(actorRole, ["owner", "admin"], res)) return;
      const targetRole = await membershipRole(req.params.memberUserId, req.params.organizationId);
      if (!targetRole) return res.status(404).json({ error: "Organization member not found" });
      if (targetRole === "owner") {
        const owners = await pool.query<{ value: number }>(
          `SELECT count(*)::int AS value FROM organization_members WHERE organization_id = $1 AND role = 'owner'`,
          [req.params.organizationId],
        );
        if (Number(owners.rows[0]?.value ?? 0) <= 1) {
          return res.status(409).json({ error: "The final organization owner cannot be removed" });
        }
        if (actorRole !== "owner") {
          return res.status(403).json({ error: "Only an owner may remove another owner" });
        }
      }
      await pool.query(
        `DELETE FROM organization_members WHERE organization_id = $1 AND user_id = $2`,
        [req.params.organizationId, req.params.memberUserId],
      );
      return res.json({ ok: true, data: { removedUserId: req.params.memberUserId } });
    },
  );

  app.post(
    "/api/organizations/:organizationId/transfer-ownership",
    requireAuth,
    requireVerifiedEmail,
    async (req: Request, res: Response) => {
      const currentUserId = userId(req)!;
      const actorRole = await membershipRole(currentUserId, req.params.organizationId);
      if (!requireRole(actorRole, ["owner"], res)) return;
      const targetUserId = typeof req.body?.userId === "string" ? req.body.userId : "";
      if (!targetUserId || targetUserId === currentUserId) {
        return res.status(400).json({ error: "A different organization member is required" });
      }
      const targetRole = await membershipRole(targetUserId, req.params.organizationId);
      if (!targetRole) return res.status(404).json({ error: "Target organization member not found" });
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        await client.query(
          `UPDATE organization_members SET role = 'owner' WHERE organization_id = $1 AND user_id = $2`,
          [req.params.organizationId, targetUserId],
        );
        await client.query(
          `UPDATE organization_members SET role = 'admin' WHERE organization_id = $1 AND user_id = $2`,
          [req.params.organizationId, currentUserId],
        );
        await client.query("COMMIT");
        return res.json({ ok: true, data: { ownerUserId: targetUserId } });
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
    },
  );
}
