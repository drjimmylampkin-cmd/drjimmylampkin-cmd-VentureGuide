import { db } from './db';
import { users } from '@shared/schema';
import { eq, or } from 'drizzle-orm';
import type { UserRole } from './roleConfig';
import { hashPassword, verifyPassword } from './lib/passwords';

export async function authenticateUser(identifier: string, password: string) {
  const normalizedIdentifier = identifier.trim().toLowerCase();
  const [user] = await db.select()
    .from(users)
    .where(
      or(
        eq(users.username, normalizedIdentifier),
        eq(users.email, normalizedIdentifier)
      )
    )
    .limit(1);

  if (!user) {
    return null;
  }

  const isValid = await verifyPassword(password, user.password);
  if (!isValid) {
    return null;
  }

  const { password: _, ...userWithoutPassword } = user;
  return userWithoutPassword;
}

export async function createUser(
  username: string,
  email: string,
  password: string,
  role?: UserRole
) {
  const hashedPassword = await hashPassword(password);
  // Public identity creation must never infer staff privileges from an email
  // address. Bootstrap/invitation and other trusted provisioning paths pass an
  // explicit role; every other caller receives the least-privileged role.
  const assignedRole = role ?? 'user';

  const [newUser] = await db.insert(users).values({
    username,
    email,
    password: hashedPassword,
    role: assignedRole,
  }).returning();

  const { password: _, ...userWithoutPassword } = newUser;
  return userWithoutPassword;
}

export async function getUserByEmail(email: string) {
  const [user] = await db.select()
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (!user) return null;
  
  const { password: _, ...userWithoutPassword } = user;
  return userWithoutPassword;
}

export async function getUserById(id: string) {
  const [user] = await db.select()
    .from(users)
    .where(eq(users.id, id))
    .limit(1);

  if (!user) return null;
  
  const { password: _, ...userWithoutPassword } = user;
  return userWithoutPassword;
}
