import crypto from 'node:crypto';
import { hashPassword } from 'better-auth/crypto';
import { z } from 'zod';
import { ActivityAction, ContentType } from '../../generated/prisma/enums.ts';
import { SYSTEM_ACTOR, logActivity } from '../audit/activity.ts';
import type { Db } from '../db/client.ts';
import { passwordProblem } from './password-policy.ts';
import { attemptKey } from './rate-limit.ts';

// Owner provisioning (npm run admin:create-owner). There is exactly ONE administrative account and
// no registration page. The password is hashed with Better Auth's own scrypt implementation, so
// sign-in verifies it unchanged. Plain Node imports only: run by scripts/create-owner.ts.

export class OwnerError extends Error {}

const nameSchema = z.string().trim().min(1, 'Enter a name.').max(120, 'Use at most 120 characters.');
const emailSchema = z.string().trim().toLowerCase().max(254).email('Enter a valid e-mail address.');

function check(password: string, email: string): void {
  const problem = passwordProblem(password, { email });
  if (problem) throw new OwnerError(problem);
}

export async function createOwner(database: Db, input: { name: string; email: string; password: string }): Promise<{ id: string; email: string }> {
  const name = nameSchema.safeParse(input.name);
  const email = emailSchema.safeParse(input.email);
  if (!name.success) throw new OwnerError(name.error.issues[0]?.message ?? 'Invalid name.');
  if (!email.success) throw new OwnerError(email.error.issues[0]?.message ?? 'Invalid e-mail address.');
  check(input.password, email.data);
  const hash = await hashPassword(input.password);
  return database.$transaction(async (tx) => {
    if ((await tx.adminUser.count()) > 0) throw new OwnerError('An Owner account already exists. Use --reset-password to set a new password for it.');
    const id = crypto.randomUUID();
    await tx.adminUser.create({ data: { id, name: name.data, email: email.data, emailVerified: true } });
    await tx.adminAccount.create({ data: { id: crypto.randomUUID(), accountId: id, providerId: 'credential', userId: id, password: hash } });
    await logActivity(tx, SYSTEM_ACTOR, { action: ActivityAction.CREATE, entityType: ContentType.ACCOUNT, entityId: id, entityLabel: name.data, summary: 'Owner account provisioned from the command line' });
    return { id, email: email.data };
  });
}

/** Sets a new password, signs out every session and clears the sign-in lock for the account. */
export async function resetOwnerPassword(database: Db, input: { email: string; password: string }): Promise<void> {
  const email = emailSchema.safeParse(input.email);
  if (!email.success) throw new OwnerError(email.error.issues[0]?.message ?? 'Invalid e-mail address.');
  check(input.password, email.data);
  const hash = await hashPassword(input.password);
  await database.$transaction(async (tx) => {
    const user = await tx.adminUser.findUnique({ where: { email: email.data } });
    if (!user) throw new OwnerError('No Owner account has this e-mail address.');
    const updated = await tx.adminAccount.updateMany({ where: { userId: user.id, providerId: 'credential' }, data: { password: hash } });
    if (updated.count === 0) await tx.adminAccount.create({ data: { id: crypto.randomUUID(), accountId: user.id, providerId: 'credential', userId: user.id, password: hash } });
    await tx.adminSession.deleteMany({ where: { userId: user.id } });
    await tx.loginAttempt.deleteMany({ where: { key: attemptKey('email', email.data) } });
    await logActivity(tx, SYSTEM_ACTOR, { action: ActivityAction.PASSWORD_CHANGE, entityType: ContentType.ACCOUNT, entityId: user.id, entityLabel: user.name, summary: 'Password reset from the command line; all sessions were signed out' });
  });
}
