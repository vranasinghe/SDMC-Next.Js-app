import { betterAuth } from 'better-auth/minimal';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { nextCookies } from 'better-auth/next-js';
import { SESSION_COOKIE_PREFIX, SESSION_MAX_AGE_SECONDS, SESSION_UPDATE_AGE_SECONDS } from '../../lib/auth-constants.ts';
import { db, type Db } from '../db/client.ts';
import { PASSWORD_MAX, PASSWORD_MIN } from './password-policy.ts';

// Better Auth, used SERVER-SIDE ONLY (docs/admin/06_SECURITY_REPORT.md §2):
//   • no catch-all /api/auth route is mounted, so none of its HTTP endpoints exist; sign-in,
//     sign-out, password change and session listing are called as functions from Server Actions
//     (whose Origin check Next.js enforces);
//   • public sign-up is disabled; there is no e-mail flow and no password-reset page (the Owner
//     resets a lost password with `npm run admin:create-owner -- --reset-password`);
//   • sign-in is rate-limited by src/server/auth/rate-limit.ts around the only sign-in path;
//   • sessions: database-backed (no cookie cache, so revocation is immediate), 8 h sliding,
//     refreshed at most hourly; an absolute 24 h limit is enforced in session.ts.
// Created lazily: the public website never needs BETTER_AUTH_SECRET.

/** Exported for the integration tests, which pass the test database. */
export function createAuth(database: Db = db()) {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('BETTER_AUTH_SECRET must be set to a random value of at least 32 characters (see .env.example).');
  }
  const baseURL = process.env.BETTER_AUTH_URL || undefined;
  return betterAuth({
    secret,
    baseURL,
    trustedOrigins: baseURL ? [baseURL] : [],
    database: prismaAdapter(database, { provider: 'postgresql' }),
    user: {
      modelName: 'adminUser',
      additionalFields: { active: { type: 'boolean', defaultValue: true, input: false } },
    },
    session: { modelName: 'adminSession', expiresIn: SESSION_MAX_AGE_SECONDS, updateAge: SESSION_UPDATE_AGE_SECONDS },
    account: { modelName: 'adminAccount' },
    verification: { modelName: 'adminVerification' },
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      autoSignIn: false,
      minPasswordLength: PASSWORD_MIN,
      maxPasswordLength: PASSWORD_MAX,
      revokeSessionsOnPasswordReset: true,
    },
    // Better Auth's limiter only covers its HTTP endpoints, which are not mounted.
    rateLimit: { enabled: false },
    telemetry: { enabled: false },
    advanced: {
      cookiePrefix: SESSION_COOKIE_PREFIX,
      useSecureCookies: process.env.NODE_ENV === 'production',
    },
    plugins: [nextCookies()], // must stay last: writes the session cookie from Server Actions
  });
}

type Auth = ReturnType<typeof createAuth>;
const globalForAuth = globalThis as unknown as { sdmcAuth?: Auth };

export function getAuth(): Auth {
  globalForAuth.sdmcAuth ??= createAuth();
  return globalForAuth.sdmcAuth;
}
