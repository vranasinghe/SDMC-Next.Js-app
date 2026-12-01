import { cookies } from 'next/headers';
import type { ReactNode } from 'react';
import { AdminShell } from '@/components/admin/shell/AdminShell';
import { SIDEBAR_COOKIE } from '@/components/admin/shell/constants';
import { requireAdmin } from '@/server/auth/session';
import { signOutAction } from '../actions';

// Every admin page except sign-in. requireAdmin() validates the session in the database and
// redirects to /admin/login otherwise; pages and actions call it again for their own data.
export default async function PanelLayout({ children }: { children: ReactNode }) {
  const admin = await requireAdmin();
  const collapsed = (await cookies()).get(SIDEBAR_COOKIE)?.value === 'collapsed';
  return (
    <AdminShell user={admin.user} initialCollapsed={collapsed} signOutAction={signOutAction}>
      {children}
    </AdminShell>
  );
}
