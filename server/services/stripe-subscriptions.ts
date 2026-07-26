import { randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import type Stripe from "stripe";
import { pool } from "../db";

const PRO_FEATURES = {
  formationWizard: true,
  fundingDirectory: true,
  fullDocumentLibrary: true,
  unlimitedNameGeneration: true,
  advancedChecklist: true,
  complianceAlerts: true,
  savedDocumentDownloads: true,
  collaboration: true,
  liveFilings: false,
  productionMl: false,
} as const;

const FREE_FEATURES = {
  formationWizard: false,
  fundingDirectory: false,
  fullDocumentLibrary: false,
  unlimitedNameGeneration: false,
  advancedChecklist: false,
  complianceAlerts: false,
  savedDocumentDownloads: false,
  collaboration: true,
  liveFilings: false,
  productionMl: false,
} as const;

const PRO_LIMITS = {
  members: 10,
  businessPlans: 100,
  monthlyAiRuns: 2000,
} as const;

const FREE_LIMITS = {
  members: 3,
  businessPlans: 10,
  monthlyAiRuns: 100,
} as const;

const ENTITLED_STATUSES = new Set(["active", "trialing", "past_due"]);

export interface BillingOrganization {
  id: string;
  name: string;
}

export interface ReconciliationResult {
  userId: string;
  customerId: string | null;
  organizationId: string | null;
  subscriptionId: string | null;
  subscriptionStatus: string;
  entitled: boolean;
}

interface SubscriptionSubject {
  userId?: string | null;
  organizationId?: string | null;
  customerId?: string | null;
  subscriptionStatus: string;
}

function stripeId(value: string | { id: string } | null | undefined): string | null {
  if (!value) return null;
  return typeof value === "string" ? value : value.id;
}

function accessForStatus(status: string): {
  entitled: boolean;
  userStatus: string;
  plan: "free" | "pro";
} {
  const entitled = ENTITLED_STATUSES.has(status);
  return {
    entitled,
    userStatus:
      status === "past_due"
        ? "past_due"
        : entitled
          ? "active"
          : "inactive",
    plan: entitled ? "pro" : "free",
  };
}

async function selectBillingOrganization(
  client: PoolClient,
  userId: string,
  requestedOrganizationId?: string | null,
): Promise<BillingOrganization | null> {
  if (requestedOrganizationId) {
    const requested = await client.query<BillingOrganization>(
      `
        SELECT organization.id, organization.name
        FROM organization_members AS membership
        JOIN organizations AS organization
          ON organization.id = membership.organization_id
        WHERE membership.user_id = $1
          AND organization.id = $2
          AND membership.role IN ('owner', 'admin')
        LIMIT 1
      `,
      [userId, requestedOrganizationId],
    );
    if (!requested.rows[0]) {
      const error = new Error(
        "Only an organization owner or administrator can change its billing plan.",
      ) as Error & { status?: number };
      error.status = 403;
      throw error;
    }
    return requested.rows[0];
  }

  const existing = await client.query<BillingOrganization>(
    `
      SELECT organization.id, organization.name
      FROM organization_members AS membership
      JOIN organizations AS organization
        ON organization.id = membership.organization_id
      WHERE membership.user_id = $1
        AND membership.role IN ('owner', 'admin')
      ORDER BY
        CASE membership.role WHEN 'owner' THEN 0 ELSE 1 END,
        organization.created_at ASC
      LIMIT 1
    `,
    [userId],
  );
  return existing.rows[0] ?? null;
}

async function createPersonalBillingOrganization(
  client: PoolClient,
  userId: string,
): Promise<BillingOrganization> {
  const account = await client.query<{ username: string }>(
    "SELECT username FROM users WHERE id = $1 LIMIT 1",
    [userId],
  );
  if (!account.rows[0]) {
    throw new Error("Cannot create a billing organization for an unknown user.");
  }

  const organization: BillingOrganization = {
    id: randomUUID(),
    name: `${account.rows[0].username}'s Venture`,
  };
  const slugBase =
    account.rows[0].username
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "venture";
  const slug = `${slugBase}-${randomUUID().replace(/-/g, "").slice(0, 10)}`;

  await client.query(
    `
      INSERT INTO organizations (id, name, slug, plan)
      VALUES ($1, $2, $3, 'free')
    `,
    [organization.id, organization.name, slug],
  );
  await client.query(
    `
      INSERT INTO organization_members (organization_id, user_id, role)
      VALUES ($1, $2, 'owner')
      ON CONFLICT (organization_id, user_id) DO NOTHING
    `,
    [organization.id, userId],
  );
  await client.query(
    `
      INSERT INTO organization_entitlements
        (organization_id, plan, features, limits, effective_at, updated_at)
      VALUES ($1, 'free', $2::jsonb, $3::jsonb, now(), now())
      ON CONFLICT (organization_id) DO NOTHING
    `,
    [organization.id, JSON.stringify(FREE_FEATURES), JSON.stringify(FREE_LIMITS)],
  );

  return organization;
}

export async function getOrCreateBillingOrganization(
  userId: string,
  requestedOrganizationId?: string | null,
): Promise<BillingOrganization> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [
      `ventureguide-billing-org:${userId}`,
    ]);

    const existing = await selectBillingOrganization(
      client,
      userId,
      requestedOrganizationId,
    );
    const organization =
      existing ?? (await createPersonalBillingOrganization(client, userId));

    await client.query("COMMIT");
    return organization;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function ensureStripeCustomer(
  stripe: Stripe,
  account: {
    userId: string;
    email: string;
    stripeCustomerId?: string | null;
    organizationId: string;
  },
): Promise<string> {
  const metadata = {
    ventureGuideUserId: account.userId,
    ventureGuideOrganizationId: account.organizationId,
  };

  let customerId = account.stripeCustomerId ?? null;
  if (customerId) {
    await stripe.customers.update(customerId, {
      email: account.email,
      metadata,
    });
  } else {
    const customer = await stripe.customers.create(
      {
        email: account.email,
        metadata,
      },
      {
        idempotencyKey: `ventureguide-customer-${account.userId}`,
      },
    );
    customerId = customer.id;
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      "UPDATE users SET stripe_customer_id = $2 WHERE id = $1",
      [account.userId, customerId],
    );
    await client.query(
      `
        UPDATE organizations
        SET stripe_customer_id = $2
        WHERE id = $1
          AND EXISTS (
            SELECT 1
            FROM organization_members
            WHERE organization_id = $1
              AND user_id = $3
              AND role IN ('owner', 'admin')
          )
      `,
      [account.organizationId, customerId, account.userId],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }

  return customerId;
}

async function resolveSubject(
  client: PoolClient,
  subject: SubscriptionSubject,
): Promise<{ userId: string | null; organizationId: string | null }> {
  let userId = subject.userId ?? null;
  if (!userId && subject.customerId) {
    const account = await client.query<{ id: string }>(
      "SELECT id FROM users WHERE stripe_customer_id = $1 LIMIT 1",
      [subject.customerId],
    );
    userId = account.rows[0]?.id ?? null;
  }

  let organizationId = subject.organizationId ?? null;
  if (organizationId && userId) {
    const authorized = await client.query<{ id: string }>(
      `
        SELECT organization.id
        FROM organizations AS organization
        JOIN organization_members AS membership
          ON membership.organization_id = organization.id
        WHERE organization.id = $1
          AND membership.user_id = $2
          AND membership.role IN ('owner', 'admin')
        LIMIT 1
      `,
      [organizationId, userId],
    );
    organizationId = authorized.rows[0]?.id ?? null;
  }

  if (!organizationId && subject.customerId) {
    const organization = await client.query<{ id: string }>(
      "SELECT id FROM organizations WHERE stripe_customer_id = $1 LIMIT 1",
      [subject.customerId],
    );
    organizationId = organization.rows[0]?.id ?? null;
  }

  if (!organizationId && userId) {
    const organization = await selectBillingOrganization(client, userId);
    organizationId = organization?.id ?? null;
  }

  if (!organizationId && userId) {
    organizationId = (
      await createPersonalBillingOrganization(client, userId)
    ).id;
  }

  return { userId, organizationId };
}

async function applySubscriptionState(
  client: PoolClient,
  subject: SubscriptionSubject,
): Promise<{ userId: string | null; organizationId: string | null; entitled: boolean }> {
  const resolved = await resolveSubject(client, subject);
  const access = accessForStatus(subject.subscriptionStatus);

  if (resolved.userId) {
    await client.query(
      `
        UPDATE users
        SET
          role = CASE
            WHEN $2::boolean THEN
              CASE WHEN role IN ('admin', 'developer') THEN role ELSE 'pro' END
            ELSE
              CASE WHEN role = 'pro' THEN 'user' ELSE role END
          END,
          subscription_status = $3,
          stripe_customer_id = COALESCE($4, stripe_customer_id)
        WHERE id = $1
      `,
      [
        resolved.userId,
        access.entitled,
        access.userStatus,
        subject.customerId ?? null,
      ],
    );
  }

  if (resolved.organizationId) {
    await client.query(
      `
        UPDATE organizations
        SET
          plan = $2,
          stripe_customer_id = COALESCE($3, stripe_customer_id)
        WHERE id = $1
      `,
      [resolved.organizationId, access.plan, subject.customerId ?? null],
    );
    await client.query(
      `
        INSERT INTO organization_entitlements
          (organization_id, plan, features, limits, effective_at, expires_at, updated_at)
        VALUES ($1, $2, $3::jsonb, $4::jsonb, now(), NULL, now())
        ON CONFLICT (organization_id) DO UPDATE SET
          plan = EXCLUDED.plan,
          features = EXCLUDED.features,
          limits = EXCLUDED.limits,
          effective_at = CASE
            WHEN organization_entitlements.plan IS DISTINCT FROM EXCLUDED.plan
              THEN now()
            ELSE organization_entitlements.effective_at
          END,
          expires_at = NULL,
          updated_at = now()
      `,
      [
        resolved.organizationId,
        access.plan,
        JSON.stringify(access.entitled ? PRO_FEATURES : FREE_FEATURES),
        JSON.stringify(access.entitled ? PRO_LIMITS : FREE_LIMITS),
      ],
    );
  }

  return { ...resolved, entitled: access.entitled };
}

function webhookSubject(event: Stripe.Event): SubscriptionSubject | null {
  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    return {
      userId:
        session.metadata?.ventureGuideUserId ??
        session.metadata?.userId ??
        session.client_reference_id,
      organizationId: session.metadata?.ventureGuideOrganizationId,
      customerId: stripeId(session.customer),
      subscriptionStatus:
        session.payment_status === "unpaid" ? "inactive" : "active",
    };
  }

  if (
    event.type === "customer.subscription.created" ||
    event.type === "customer.subscription.updated" ||
    event.type === "customer.subscription.deleted"
  ) {
    const subscription = event.data.object as Stripe.Subscription;
    return {
      userId: subscription.metadata?.ventureGuideUserId,
      organizationId: subscription.metadata?.ventureGuideOrganizationId,
      customerId: stripeId(subscription.customer),
      subscriptionStatus:
        event.type === "customer.subscription.deleted"
          ? "canceled"
          : subscription.status,
    };
  }

  if (event.type === "invoice.payment_failed") {
    const invoice = event.data.object as Stripe.Invoice;
    return {
      customerId: stripeId(invoice.customer),
      subscriptionStatus: "past_due",
    };
  }

  return null;
}

async function authoritativeWebhookSubject(
  stripe: Stripe | undefined,
  event: Stripe.Event,
  payloadSubject: SubscriptionSubject | null,
): Promise<SubscriptionSubject | null> {
  if (!stripe || !payloadSubject?.customerId) {
    return payloadSubject;
  }

  const tracksSubscriptionState =
    event.type === "checkout.session.completed" ||
    event.type === "customer.subscription.created" ||
    event.type === "customer.subscription.updated" ||
    event.type === "customer.subscription.deleted" ||
    event.type === "invoice.payment_failed";
  if (!tracksSubscriptionState) {
    return payloadSubject;
  }

  const subscriptions = await stripe.subscriptions.list({
    customer: payloadSubject.customerId,
    status: "all",
    limit: 100,
  });
  const current = selectCurrentSubscription(subscriptions.data);
  if (!current) {
    return event.type === "checkout.session.completed"
      ? payloadSubject
      : { ...payloadSubject, subscriptionStatus: "inactive" };
  }

  return {
    userId:
      current.metadata?.ventureGuideUserId ?? payloadSubject.userId,
    organizationId:
      current.metadata?.ventureGuideOrganizationId ??
      payloadSubject.organizationId,
    customerId: payloadSubject.customerId,
    subscriptionStatus:
      event.type === "invoice.payment_failed" && current.status === "active"
        ? "past_due"
        : current.status,
  };
}

export async function applyStripeWebhookEvent(
  event: Stripe.Event,
  stripe?: Stripe,
): Promise<{ processed: boolean; entitled?: boolean }> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [event.id]);
    const inserted = await client.query<{ id: string }>(
      `
        INSERT INTO stripe_events (id, type)
        VALUES ($1, $2)
        ON CONFLICT (id) DO NOTHING
        RETURNING id
      `,
      [event.id, event.type],
    );

    if (!inserted.rows[0]) {
      await client.query("COMMIT");
      return { processed: false };
    }

    const subject = await authoritativeWebhookSubject(
      stripe,
      event,
      webhookSubject(event),
    );
    const result = subject
      ? await applySubscriptionState(client, subject)
      : undefined;

    await client.query("COMMIT");
    return { processed: true, entitled: result?.entitled };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

function selectCurrentSubscription(
  subscriptions: Stripe.Subscription[],
): Stripe.Subscription | null {
  const rank: Record<string, number> = {
    active: 0,
    trialing: 1,
    past_due: 2,
    unpaid: 3,
    paused: 4,
    incomplete: 5,
    incomplete_expired: 6,
    canceled: 7,
  };
  return (
    [...subscriptions].sort(
      (a, b) =>
        (rank[a.status] ?? 99) - (rank[b.status] ?? 99) ||
        b.created - a.created,
    )[0] ?? null
  );
}

export async function reconcileUserSubscription(
  stripe: Stripe,
  userId: string,
): Promise<ReconciliationResult> {
  const account = await pool.query<{
    id: string;
    stripe_customer_id: string | null;
  }>(
    "SELECT id, stripe_customer_id FROM users WHERE id = $1 LIMIT 1",
    [userId],
  );
  const row = account.rows[0];
  if (!row) {
    throw new Error("Cannot reconcile an unknown user.");
  }

  if (!row.stripe_customer_id) {
    return {
      userId,
      customerId: null,
      organizationId: null,
      subscriptionId: null,
      subscriptionStatus: "unconfigured",
      entitled: false,
    };
  }

  const subscriptions = await stripe.subscriptions.list({
    customer: row.stripe_customer_id,
    status: "all",
    limit: 100,
  });
  const current = selectCurrentSubscription(subscriptions.data);
  const subscriptionStatus = current?.status ?? "inactive";
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await applySubscriptionState(client, {
      userId,
      organizationId: current?.metadata?.ventureGuideOrganizationId,
      customerId: row.stripe_customer_id,
      subscriptionStatus,
    });
    await client.query("COMMIT");
    return {
      userId,
      customerId: row.stripe_customer_id,
      organizationId: result.organizationId,
      subscriptionId: current?.id ?? null,
      subscriptionStatus,
      entitled: result.entitled,
    };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function reconcileAllStripeSubscriptions(
  stripe: Stripe,
  concurrency = 4,
): Promise<{ checked: number; failed: Array<{ userId: string; error: string }> }> {
  const accounts = await pool.query<{ id: string }>(
    `
      SELECT id
      FROM users
      WHERE stripe_customer_id IS NOT NULL
      ORDER BY id
    `,
  );
  const failed: Array<{ userId: string; error: string }> = [];
  let cursor = 0;

  async function worker(): Promise<void> {
    while (cursor < accounts.rows.length) {
      const index = cursor;
      cursor += 1;
      const userId = accounts.rows[index].id;
      try {
        await reconcileUserSubscription(stripe, userId);
      } catch (error) {
        failed.push({
          userId,
          error: error instanceof Error ? error.message : "Unknown error",
        });
      }
    }
  }

  const workerCount = Math.max(1, Math.min(concurrency, accounts.rows.length || 1));
  await Promise.all(Array.from({ length: workerCount }, () => worker()));
  return { checked: accounts.rows.length, failed };
}
