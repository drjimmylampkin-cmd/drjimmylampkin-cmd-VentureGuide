import { db } from './db';
import { users } from '@shared/schema';
import { eq, sql } from 'drizzle-orm';
import {
  DEFAULT_USERS_PASSWORD_ENV,
  getDefaultUsersPassword,
  USERS_TO_CREATE,
} from './defaultUsers';
import { captureException, captureMessage } from './lib/observability';
import { hashPassword } from './lib/passwords';

/**
 * Cheap early-out: if any user row already exists, skip the seed entirely.
 * In production with autoscaling this avoids re-bcrypting on every pod
 * boot. The first deploy still runs the full seed; subsequent boots are
 * a single SELECT.
 *
 * Note: checks for existing *rows*, not migration state. An empty table
 * (schema applied, zero rows) correctly returns false so the seed runs.
 */
async function hasExistingUsers(): Promise<boolean> {
  const [row] = await db.select({ id: users.id }).from(users).limit(1);
  return Boolean(row);
}

export async function ensureDefaultUsers() {
  if (await hasExistingUsers()) {
    captureMessage(
      "info",
      "seed-users",
      "Users already exist — skipping default-user seed.",
    );
    return;
  }

  const password = getDefaultUsersPassword();
  if (!password) {
    captureMessage(
      'info',
      'seed-users',
      `Skipping default user seeding: ${DEFAULT_USERS_PASSWORD_ENV} is not configured.`,
    );
    return;
  }

  // All default users share the same password by design — hash once and reuse.
  const hashedPassword = await hashPassword(password);

  for (const userData of USERS_TO_CREATE) {
    try {
      const existingUser = await db.select()
        .from(users)
        .where(sql`lower(${users.username}) = ${userData.username.toLowerCase()}`)
        .limit(1);

      const existingByEmail = existingUser.length === 0
        ? await db.select().from(users).where(eq(users.email, userData.email)).limit(1)
        : [];

      if (existingUser.length > 0) {
        await db.update(users)
          .set({
            email: userData.email,
            password: hashedPassword,
            role: userData.role,
          })
          .where(sql`lower(${users.username}) = ${userData.username.toLowerCase()}`);
      } else if (existingByEmail.length > 0) {
        await db.update(users)
          .set({
            username: userData.username,
            password: hashedPassword,
            role: userData.role,
          })
          .where(eq(users.email, userData.email));
      } else {
        await db.insert(users).values({
          username: userData.username,
          email: userData.email,
          password: hashedPassword,
          role: userData.role,
        });
      }
    } catch (error) {
      const code =
        error && typeof error === 'object' && 'code' in error
          ? error.code
          : undefined;
      if (code !== '23505') {
        captureException(error, 'seed-users', {
          username: userData.username,
        });
      }
    }
  }
}

if (process.argv[1]?.includes('seed-users')) {
  console.log('Seeding users...');
  ensureDefaultUsers()
    .then(() => {
      console.log('Users seeded successfully');
      process.exit(0);
    })
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}
