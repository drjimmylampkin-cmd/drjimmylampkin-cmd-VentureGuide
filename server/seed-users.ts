import { db } from "./db";
import { users } from "@shared/schema";
import { eq, sql } from "drizzle-orm";
import {
  DEFAULT_USERS_PASSWORD_ENV,
  getDefaultUsersPassword,
  USERS_TO_CREATE,
} from "./defaultUsers";
import { captureException, captureMessage } from "./lib/observability";
import { hashPassword } from "./lib/passwords";

/**
 * Development-only convenience seeding.
 *
 * Production administrator creation is intentionally handled by the one-time
 * `npm run bootstrap:admin` invitation flow. The web process must never create
 * known privileged usernames or shared-password accounts during startup.
 */
export async function ensureDefaultUsers() {
  if (process.env.NODE_ENV === "production") {
    captureMessage(
      "info",
      "seed-users",
      "Production default-user seeding is disabled; use bootstrap:admin.",
    );
    return;
  }

  const password = getDefaultUsersPassword();
  if (!password) {
    captureMessage(
      "info",
      "seed-users",
      `Skipping development user seeding: ${DEFAULT_USERS_PASSWORD_ENV} is not configured.`,
    );
    return;
  }

  const hashedPassword = await hashPassword(password);

  for (const userData of USERS_TO_CREATE) {
    try {
      const existingUser = await db
        .select()
        .from(users)
        .where(
          sql`lower(${users.username}) = ${userData.username.toLowerCase()}`,
        )
        .limit(1);

      const existingByEmail =
        existingUser.length === 0
          ? await db
              .select()
              .from(users)
              .where(eq(users.email, userData.email))
              .limit(1)
          : [];

      // Development fixtures have no real inbox. Mark them verified
      // explicitly so the production verification gate does not make the
      // documented local sign-in flow impossible.
      const developmentIdentity = {
        email: userData.email,
        password: hashedPassword,
        role: userData.role,
        emailVerified: "true",
      } as const;

      if (existingUser.length > 0) {
        await db
          .update(users)
          .set(developmentIdentity)
          .where(
            sql`lower(${users.username}) = ${userData.username.toLowerCase()}`,
          );
      } else if (existingByEmail.length > 0) {
        await db
          .update(users)
          .set({
            ...developmentIdentity,
            username: userData.username,
          })
          .where(eq(users.email, userData.email));
      } else {
        await db.insert(users).values({
          username: userData.username,
          ...developmentIdentity,
        });
      }
    } catch (error) {
      const code =
        error && typeof error === "object" && "code" in error
          ? error.code
          : undefined;
      if (code !== "23505") {
        captureException(error, "seed-users", {
          username: userData.username,
        });
      }
    }
  }
}

if (process.argv[1]?.includes("seed-users")) {
  console.log("Seeding development users...");
  ensureDefaultUsers()
    .then(() => {
      console.log("Development user seeding completed");
      process.exit(0);
    })
    .catch((error) => {
      console.error("Seed failed:", error);
      process.exit(1);
    });
}
