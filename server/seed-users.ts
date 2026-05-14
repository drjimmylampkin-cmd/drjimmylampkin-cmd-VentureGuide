import bcrypt from 'bcryptjs';
import { db } from './db';
import { users } from '@shared/schema';
import { eq, sql } from 'drizzle-orm';
import {
  DEFAULT_USERS_PASSWORD_ENV,
  getDefaultUsersPassword,
  USERS_TO_CREATE,
} from './defaultUsers';
import { captureException, captureMessage } from './lib/observability';

export async function ensureDefaultUsers() {
  const password = getDefaultUsersPassword();

  if (!password) {
/**
 * Resolve the seed password.
 *
 * - In production: REQUIRED to come from `DEV_SEED_USER_PASSWORD`. If the env
 *   var is not set we skip seeding entirely rather than ship a known-public
 *   credential. Returning `null` signals "do not seed".
 * - Outside production: prefer `DEV_SEED_USER_PASSWORD`; fall back to a
 *   generated random password (logged once at startup) so local dev still
 *   gets accounts but the credential never lands in source control.
 */
function resolveSeedPassword(): string | null {
  const fromEnv = runtimeEnv.DEV_SEED_USER_PASSWORD;
  if (fromEnv) return fromEnv;

  if (runtimeEnv.NODE_ENV === 'production') {
    captureMessage(
      'info',
      'seed-users',
      `Skipping default user seeding: ${DEFAULT_USERS_PASSWORD_ENV} is not configured.`,
    );
    return;
  }

  const hashedPassword = await bcrypt.hash(password, 12);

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
