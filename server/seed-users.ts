import bcrypt from 'bcryptjs';
import { db } from './db';
import { users } from '@shared/schema';
import { eq } from 'drizzle-orm';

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

async function seedUsers() {
  console.log('Seeding users...');
  
  const hashedPassword = await bcrypt.hash(PASSWORD, 10);
  
  for (const userData of USERS_TO_CREATE) {
    try {
      const existingUser = await db.select()
        .from(users)
        .where(eq(users.username, userData.username))
        .limit(1);
      
      if (existingUser.length > 0) {
        console.log(`User ${userData.username} already exists, updating...`);
        await db.update(users)
          .set({
            email: userData.email,
            password: hashedPassword,
            role: userData.role,
          })
          .where(eq(users.username, userData.username));
        console.log(`Updated user: ${userData.username} (${userData.role})`);
      } else {
        await db.insert(users).values({
          username: userData.username,
          email: userData.email,
          password: hashedPassword,
          role: userData.role,
        });
        console.log(`Created user: ${userData.username} (${userData.role})`);
      }
    } catch (error: any) {
      if (error.code === '23505') {
        console.log(`User with email ${userData.email} already exists, skipping...`);
      } else {
        console.error(`Error creating user ${userData.username}:`, error.message);
      }
    }
  }
  
  console.log('\n=== Users Seeded Successfully ===');
  console.log('Username: jmlampkinjr, Role: developer');
  console.log('Username: Admin787, Role: admin');
  console.log('Username: Admin187, Role: user');
  
  process.exit(0);
}

seedUsers().catch(console.error);
