'use server';

import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { ActivityAction, ContentType } from '@/generated/prisma/enums';
import { revokeOtherSessions, updateProfileName } from '@/server/account/account';
import { logActivity } from '@/server/audit/activity';
import { getAuth } from '@/server/auth/auth';
import { clientIp } from '@/server/auth/client-ip';
import { passwordProblem } from '@/server/auth/password-policy';
import { recordSignInAttempt, signInBlockedMinutes } from '@/server/auth/rate-limit';
import { requireAdmin } from '@/server/auth/session';
import { db } from '@/server/db/client';

export interface FormState { ok?: boolean; message?: string | null; errors?: Record<string, string> }

export async function updateProfileAction(_prev: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const r = await updateProfileName(db(), { id: admin.user.id, name: admin.user.name }, String(form.get('name') ?? '').slice(0, 500));
  if (!r.ok) return { ok: false, message: r.message, errors: { name: r.message } };
  revalidatePath('/admin', 'layout');
  return { ok: true, message: 'Your name was saved.' };
}

export async function changePasswordAction(_prev: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const current = String(form.get('currentPassword') ?? '').slice(0, 256);
  const next = String(form.get('newPassword') ?? '').slice(0, 256);
  const confirm = String(form.get('confirmPassword') ?? '').slice(0, 256);
  const errors: Record<string, string> = {};
  if (!current) errors.currentPassword = 'Enter your current password.';
  const problem = passwordProblem(next, { email: admin.user.email, name: admin.user.name });
  if (problem) errors.newPassword = problem;
  else if (next === current) errors.newPassword = 'Choose a password different from the current one.';
  if (!errors.newPassword && confirm !== next) errors.confirmPassword = 'The two new passwords do not match.';
  if (Object.keys(errors).length) return { ok: false, message: 'The password was not changed.', errors };

  // The current-password check counts towards the same lock-out as signing in.
  const requestHeaders = await headers();
  const ip = clientIp(requestHeaders);
  const database = db();
  const wait = await signInBlockedMinutes(database, admin.user.email, ip);
  if (wait > 0) return { ok: false, message: `Too many unsuccessful attempts. Try again in ${wait} minute${wait === 1 ? '' : 's'}.` };

  try {
    await getAuth().api.changePassword({ body: { currentPassword: current, newPassword: next, revokeOtherSessions: true }, headers: requestHeaders });
  } catch {
    await recordSignInAttempt(database, admin.user.email, ip, false);
    return { ok: false, message: 'The password was not changed.', errors: { currentPassword: 'The current password is incorrect.' } };
  }
  await logActivity(database, admin.actor, { action: ActivityAction.PASSWORD_CHANGE, entityType: ContentType.ACCOUNT, entityId: admin.user.id, entityLabel: admin.user.name, summary: 'Changed password; other sessions were signed out' });
  revalidatePath('/admin/account');
  return { ok: true, message: 'Your password was changed. Any other signed-in browsers were signed out.' };
}

export async function revokeOtherSessionsAction(): Promise<FormState> {
  const admin = await requireAdmin();
  const count = await revokeOtherSessions(db(), { id: admin.user.id, name: admin.user.name }, admin.sessionId);
  revalidatePath('/admin/account');
  return { ok: true, message: count === 0 ? 'No other sessions were signed in.' : count === 1 ? '1 other session was signed out.' : `${count} other sessions were signed out.` };
}
