'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { ActivityAction, ContentType } from '@/generated/prisma/enums';
import { SYSTEM_ACTOR, logActivity } from '@/server/audit/activity';
import { getAuth } from '@/server/auth/auth';
import { clientIp } from '@/server/auth/client-ip';
import { safeAdminPath } from '@/server/auth/paths';
import { recordSignInAttempt, signInBlockedMinutes } from '@/server/auth/rate-limit';
import { db } from '@/server/db/client';

export interface SignInState {
  readonly error?: string;
  readonly email?: string;
}

// One message for every failed sign-in, so the form never reveals whether an address has an account.
const GENERIC_ERROR = 'The e-mail address or password is incorrect.';

export async function signInAction(_previous: SignInState, form: FormData): Promise<SignInState> {
  const email = String(form.get('email') ?? '').trim().toLowerCase().slice(0, 254);
  const password = String(form.get('password') ?? '').slice(0, 256);
  const destination = safeAdminPath(form.get('next'));
  if (!email || !password) return { error: 'Enter your e-mail address and password.', email };

  const requestHeaders = await headers();
  const ip = clientIp(requestHeaders);
  const database = db();

  const wait = await signInBlockedMinutes(database, email, ip);
  if (wait > 0) {
    return { error: `Too many unsuccessful attempts. For your security, signing in is paused for ${wait} minute${wait === 1 ? '' : 's'}.`, email };
  }

  let user: { id: string; name: string } | null = null;
  try {
    const result = await getAuth().api.signInEmail({ body: { email, password }, headers: requestHeaders });
    user = { id: result.user.id, name: result.user.name };
  } catch {
    user = null; // wrong password, unknown address or disabled account: same answer
  }

  await recordSignInAttempt(database, email, ip, user !== null);
  if (!user) {
    // Logged only for the real account, so random addresses cannot flood the activity log.
    // Neither the address nor the client IP is recorded.
    const owner = await database.adminUser.findUnique({ where: { email }, select: { id: true, name: true } });
    if (owner) await logActivity(database, SYSTEM_ACTOR, { action: ActivityAction.LOGIN_FAILED, entityType: ContentType.ACCOUNT, entityId: owner.id, entityLabel: owner.name, summary: 'Unsuccessful sign-in attempt' });
    return { error: GENERIC_ERROR, email };
  }

  await logActivity(database, { id: user.id, name: user.name }, { action: ActivityAction.LOGIN, entityType: ContentType.ACCOUNT, entityId: user.id, entityLabel: user.name, summary: 'Signed in' });
  redirect(destination);
}
