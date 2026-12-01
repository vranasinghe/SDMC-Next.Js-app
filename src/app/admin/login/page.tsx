import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { safeAdminPath } from '@/server/auth/paths';
import { getAdmin } from '@/server/auth/session';
import { LoginForm } from './LoginForm';
import s from './login.module.css';

export const metadata: Metadata = { title: 'Sign in' };

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const next = safeAdminPath(typeof params.next === 'string' ? params.next : undefined);
  if (await getAdmin()) redirect(next);
  const signedOut = params.signedOut === '1';

  return (
    <div className={s.page}>
      <section className={s.band} aria-label="SDMC Admin">
        <div className={s.bandInner}>
          <span className={s.mark} aria-hidden="true">SD</span>
          <p className={s.product}>
            <span className={s.productName}>SDMC Admin</span>
            <span className={s.productSub}>Content Management System</span>
          </p>
        </div>
        <p className={s.bandNote}>Private area for the SDMC website. Sign-in attempts are limited and recorded.</p>
      </section>

      <main className={s.main}>
        <div className={s.panel}>
          <h1 className={s.title}>Sign in</h1>
          <p className={s.lead}>Use the Owner account to manage the website&rsquo;s content.</p>
          {signedOut && (
            <p className={s.notice} role="status">You have been signed out.</p>
          )}
          <LoginForm next={next === '/admin' ? '' : next} />
          <p className={s.help}>
            Lost your password? It can only be reset on the server, by whoever manages the website&rsquo;s hosting.
          </p>
          <p className={s.back}>
            {/* Plain <a>: the public site is a different area with its own stylesheet. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- deliberate full page load */}
            <a href="/">Back to the website</a>
          </p>
        </div>
      </main>
    </div>
  );
}
