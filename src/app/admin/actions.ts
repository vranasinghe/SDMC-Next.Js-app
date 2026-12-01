'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { ActivityAction, ContentType } from '@/generated/prisma/enums';
import { logActivity } from '@/server/audit/activity';
import { getAuth } from '@/server/auth/auth';
import { getAdmin } from '@/server/auth/session';
import { db } from '@/server/db/client';

/** Signs the Owner out: deletes the database session and clears the cookie. */
export async function signOutAction(): Promise<void> {
  const admin = await getAdmin();
  if (admin) {
    await getAuth().api.signOut({ headers: await headers() });
    await logActivity(db(), admin.actor, { action: ActivityAction.LOGOUT, entityType: ContentType.ACCOUNT, entityId: admin.user.id, entityLabel: admin.user.name, summary: 'Signed out' });
  }
  redirect('/admin/login?signedOut=1');
}
