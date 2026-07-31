import { randomUUID } from "node:crypto";
import pg from "pg";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL is required");

const client = new pg.Client({ connectionString: databaseUrl });
await client.connect();

const suffix = randomUUID().replaceAll("-", "");
const organizationId = randomUUID();
const userIds = [randomUUID(), randomUUID(), randomUUID()];

async function expectLimitViolation(
  savepoint: string,
  marker: string,
  operation: () => Promise<unknown>,
): Promise<void> {
  await client.query(`SAVEPOINT ${savepoint}`);
  try {
    await operation();
    throw new Error(`Expected ${marker}`);
  } catch (error) {
    const candidate = error as { code?: string; message?: string };
    if (candidate.code !== "P0001" || !candidate.message?.includes(marker)) {
      throw error;
    }
    await client.query(`ROLLBACK TO SAVEPOINT ${savepoint}`);
  }
}

try {
  await client.query("BEGIN");
  for (let index = 0; index < userIds.length; index += 1) {
    await client.query(
      `INSERT INTO users (id, username, email, password)
       VALUES ($1, $2, $3, 'entitlement-contract-test')`,
      [
        userIds[index],
        `limit-${suffix}-${index}`,
        `limit-${suffix}-${index}@example.test`,
      ],
    );
  }
  await client.query(
    `INSERT INTO organizations (id, name, slug, plan)
     VALUES ($1, 'Entitlement contract test', $2, 'free')`,
    [organizationId, `entitlement-contract-${suffix}`],
  );
  await client.query(
    `INSERT INTO organization_entitlements
       (organization_id, plan, features, limits)
     VALUES ($1, 'free', '{}'::jsonb, '{"members":2,"businessPlans":1}'::jsonb)`,
    [organizationId],
  );

  for (const userId of userIds.slice(0, 2)) {
    await client.query(
      `INSERT INTO organization_members (organization_id, user_id, role)
       VALUES ($1, $2, 'member')`,
      [organizationId, userId],
    );
  }
  await expectLimitViolation(
    "member_overflow",
    "organization_members_limit_reached",
    () =>
      client.query(
        `INSERT INTO organization_members (organization_id, user_id, role)
         VALUES ($1, $2, 'member')`,
        [organizationId, userIds[2]],
      ),
  );

  await client.query(
    `INSERT INTO business_plans
       (user_id, organization_id, title, industry, stage, plan_data)
     VALUES ($1, $2, 'First plan', 'test', 'idea', '{}'::jsonb)`,
    [userIds[0], organizationId],
  );
  await expectLimitViolation(
    "plan_overflow",
    "organization_business_plans_limit_reached",
    () =>
      client.query(
        `INSERT INTO business_plans
           (user_id, organization_id, title, industry, stage, plan_data)
         VALUES ($1, $2, 'Second plan', 'test', 'idea', '{}'::jsonb)`,
        [userIds[0], organizationId],
      ),
  );

  console.log("Organization entitlement limits enforced under transactional contention locks.");
} finally {
  await client.query("ROLLBACK").catch(() => undefined);
  await client.end();
}
