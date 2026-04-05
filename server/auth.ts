import bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';
import { db } from './db';
import { users } from '@shared/schema';
import { eq } from 'drizzle-orm';
import type { UserRole } from './roleConfig';

export async function authenticateUser(username: string, password: string) {
  const [user] = await db.select()
    .from(users)
    .where(eq(users.username, username))
    .limit(1);

  if (!user) {
    return null;
  }

  const isValid = await bcrypt.compare(password, user.password);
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
  role: UserRole = 'user'
) {
  const hashedPassword = await bcrypt.hash(password, 10);
  const emailVerificationToken = randomBytes(32).toString('hex');

  const [newUser] = await db.insert(users).values({
    username,
    email,
    password: hashedPassword,
    role,
    emailVerificationToken,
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
