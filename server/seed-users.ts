import bcrypt from 'bcryptjs';
import { db } from './db';
import { users } from '@shared/schema';
import { eq, sql } from 'drizzle-orm';

const USERS_TO_CREATE = [
  {
    username: 'jmlampkinjr',
    email: 'jimmy.lampkin@ravdevtech.com',
    role: 'developer',
  },
  {
    username: 'admin787',
    email: 'bts@ravdevtech.com',
    role: 'admin',
  },
  {
    username: 'admin187',
    email: 'admin187@ravdevtech.com',
    role: 'user',
  },
];

const PASSWORD = 'Delta12S#T';

export async function ensureDefaultUsers() {
  const hashedPassword = await bcrypt.hash(PASSWORD, 10);
  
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
    } catch (error: any) {
      if (error.code !== '23505') {
        console.error(`Error seeding user ${userData.username}:`, error.message);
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
