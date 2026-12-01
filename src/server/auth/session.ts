import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import type { Actor } from '../audit/activity.ts';
import { db } from '../db/client.ts';
import { getAuth } from './auth.ts';

// Server-side authorisation for EVERY admin page, Server Action and route handler. The proxy's
// cookie check only decides where to send a visitor; this validates the session in the database.

/** Absolute session lifetime, whatever the sliding refreshes (8 h idle, see auth.ts). */
export const ABSOLUTE_SESSION_MS = 24 * 60 * 60 * 1000;

export interface AdminContext {
  readonly user: { readonly id: string; readonly name: string; readonly email: string };
  readonly sessionId: string;
  readonly actor: Actor;
}

/** The signed-in Owner for this request, or null. One database check per request (React cache). */
export const getAdmin = cache(async (): Promise<AdminContext | null> => {
  const session = await getAuth().api.getSession({ headers: await headers() });
  if (!session) return null;
  const expired = Date.now() - new Date(session.session.createdAt).getTime() > ABSOLUTE_SESSION_MS;
  if (expired || session.user.active === false) {
    await db().adminSession.deleteMany({ where: { id: session.session.id } });
    return null;
  }
  const { id, name, email } = session.user;
  return { user: { id, name, email }, sessionId: session.session.id, actor: { id, name } };
});

/** The signed-in Owner; otherwise redirects to the sign-in page (never renders protected data). */
export async function requireAdmin(): Promise<AdminContext> {
  const admin = await getAdmin();
  if (!admin) redirect('/admin/login');
  return admin;
}

export { safeAdminPath } from './paths.ts';
