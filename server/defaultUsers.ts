export const USERS_TO_CREATE = [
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
] as const;

export const DEFAULT_USERS_PASSWORD_ENV = 'DEFAULT_USERS_PASSWORD';

export function getDefaultUsersPassword(): string | undefined {
  const password = process.env[DEFAULT_USERS_PASSWORD_ENV]?.trim();
  return password || undefined;
}
