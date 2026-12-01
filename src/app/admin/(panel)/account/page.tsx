import type { Metadata } from 'next';
import { PageHeader } from '@/components/admin/ui/PageHeader';
import btn from '@/components/admin/ui/button.module.css';
import { cx } from '@/components/admin/ui/cx';
import f from '@/components/admin/forms/form.module.css';
import page from '@/components/admin/ui/page.module.css';
import { formatDateTime } from '@/lib/admin/time';
import { listSessions } from '@/server/account/account';
import { requireAdmin } from '@/server/auth/session';
import { db } from '@/server/db/client';
import { signOutAction } from '../../actions';
import { PasswordForm, ProfileForm, RevokeSessionsForm } from './AccountForms';
import s from './account.module.css';

export const metadata: Metadata = { title: 'My Account' };

export default async function AccountPage() {
  const admin = await requireAdmin();
  const sessions = await listSessions(db(), admin.user.id, admin.sessionId);
  const others = sessions.filter((x) => !x.current).length;

  return (
    <div className={page.page}>
      <PageHeader title="My Account" description="Your name, password and signed-in sessions." />

      <section className={f.section} aria-labelledby="profile-title">
        <div className={f.sectionHead}>
          <h2 id="profile-title" className={f.sectionTitle}>Profile</h2>
        </div>
        <dl className={s.facts}>
          <div><dt>E-mail address</dt><dd>{admin.user.email}</dd></div>
        </dl>
        <p className={f.hint}>The e-mail address is how you sign in, so it is not changed here. Ask your technical contact if it needs to change.</p>
        <ProfileForm name={admin.user.name} />
      </section>

      <section className={f.section} aria-labelledby="password-title">
        <div className={f.sectionHead}>
          <h2 id="password-title" className={f.sectionTitle}>Password</h2>
          <p className={f.sectionText}>Changing the password signs out every other browser where you are signed in. This browser stays signed in.</p>
        </div>
        <PasswordForm />
      </section>

      <section className={f.section} aria-labelledby="sessions-title">
        <div className={f.sectionHead}>
          <h2 id="sessions-title" className={f.sectionTitle}>Signed-in sessions</h2>
          <p className={f.sectionText}>A session ends after 8 hours without activity and always after 24 hours. If you see one you do not recognise, sign it out and change your password.</p>
        </div>
        <ul className={s.sessions} aria-label="Sessions">
          {sessions.map((x) => (
            <li key={x.id} className={s.session}>
              <div>
                <strong>{x.device}</strong>{x.current && <span className={s.current}>This browser</span>}
                <p className={f.hint}>
                  Signed in {formatDateTime(x.createdAt)} · last active {formatDateTime(x.lastActive)}{x.ipAddress ? ` · ${x.ipAddress}` : ''}
                </p>
              </div>
            </li>
          ))}
        </ul>
        <div className={s.sessionActions}>
          <RevokeSessionsForm others={others} />
          <form action={signOutAction}>
            <button type="submit" className={cx(btn.button, btn.ghost)}>Sign out of this browser</button>
          </form>
        </div>
      </section>
    </div>
  );
}
