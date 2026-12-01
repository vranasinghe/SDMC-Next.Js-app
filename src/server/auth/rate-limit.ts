import crypto from 'node:crypto';
import type { Db } from '../db/client.ts';

// Sign-in rate limiting (docs/admin/06_SECURITY_REPORT.md §2). Two independent budgets over a
// sliding 15-minute window:
//   • per account (the submitted e-mail address): 5 failures — protects the single Owner account
//     against password guessing from many addresses;
//   • per client address: 20 failures — slows down spraying across addresses.
// Keys are SHA-256 hashes ("email:<address>", "ip:<address>"): no address is stored in clear.
// The limit applies whether or not the account exists, so it reveals nothing about accounts.

export const WINDOW_MS = 15 * 60 * 1000;
export const MAX_FAILURES_PER_ACCOUNT = 5;
export const MAX_FAILURES_PER_CLIENT = 20;
const RETENTION_MS = 24 * 60 * 60 * 1000;

export const attemptKey = (kind: 'email' | 'ip', value: string) =>
  crypto.createHash('sha256').update(`${kind}:${value.trim().toLowerCase()}`, 'utf8').digest('hex');

function keys(email: string, ip: string | null) {
  return [
    { key: attemptKey('email', email), max: MAX_FAILURES_PER_ACCOUNT },
    ...(ip ? [{ key: attemptKey('ip', ip), max: MAX_FAILURES_PER_CLIENT }] : []),
  ];
}

/** Minutes until another attempt is allowed, or 0 when signing in may be attempted now. */
export async function signInBlockedMinutes(database: Db, email: string, ip: string | null, now = Date.now()): Promise<number> {
  let waitMs = 0;
  for (const { key, max } of keys(email, ip)) {
    const failures = await database.loginAttempt.findMany({
      where: { key, success: false, createdAt: { gte: new Date(now - WINDOW_MS) } },
      orderBy: { createdAt: 'desc' },
      take: max,
      select: { createdAt: true },
    });
    const oldestCounted = failures[max - 1];
    if (oldestCounted) waitMs = Math.max(waitMs, oldestCounted.createdAt.getTime() + WINDOW_MS - now);
  }
  return waitMs > 0 ? Math.ceil(waitMs / 60_000) : 0;
}

/** Records an attempt. A success clears the account's failures. Rows older than a day are pruned. */
export async function recordSignInAttempt(database: Db, email: string, ip: string | null, success: boolean): Promise<void> {
  const all = keys(email, ip);
  await database.$transaction([
    database.loginAttempt.createMany({ data: all.map(({ key }) => ({ key, success })) }),
    ...(success ? [database.loginAttempt.deleteMany({ where: { key: all[0]!.key, success: false } })] : []),
    database.loginAttempt.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - RETENTION_MS) } } }),
  ]);
}
