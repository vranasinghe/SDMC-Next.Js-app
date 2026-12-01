import { ArrowRight, BookOpen, BriefcaseBusiness, CircleCheck, CircleQuestionMark, Factory, ImageUp, Images, Plus, Users } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ACTION_ICON, ACTION_LABEL, ACTION_TONE, ENTITY_LABEL } from '@/components/admin/activity';
import btn from '@/components/admin/ui/button.module.css';
import { cx } from '@/components/admin/ui/cx';
import { formatBytes } from '@/lib/admin/format';
import { formatDateTime, formatLongDate, formatRelative, greeting } from '@/lib/admin/time';
import { getDashboardData } from '@/server/admin/dashboard';
import type { ModuleOverview } from '@/server/admin/dashboard';
import { requireAdmin } from '@/server/auth/session';
import { db } from '@/server/db/client';
import s from './dashboard.module.css';

export const metadata: Metadata = { title: 'Dashboard' };

const MODULES: Record<ModuleOverview['key'], { label: string; href: string; icon: LucideIcon }> = {
  services: { label: 'Services', href: '/admin/services', icon: BriefcaseBusiness },
  industries: { label: 'Industries', href: '/admin/industries', icon: Factory },
  consultants: { label: 'Consultants', href: '/admin/consultants', icon: Users },
  articles: { label: 'Articles', href: '/admin/knowledge-centre', icon: BookOpen },
  faqs: { label: 'FAQs', href: '/admin/faqs', icon: CircleQuestionMark },
};

const plural = (n: number, word: string, many = `${word}s`) => `${n} ${n === 1 ? word : many}`;

function Count({ value, tone }: { value: number; tone?: 'live' | 'pending' }) {
  return <span className={cx(s.count, value === 0 && s.zero, value > 0 && tone === 'live' && s.live, value > 0 && tone === 'pending' && s.pending)}>{value}</span>;
}

export default async function DashboardPage() {
  const admin = await requireAdmin();
  const data = await getDashboardData(db());
  const now = new Date();
  const firstName = admin.user.name.trim().split(/\s+/)[0] ?? admin.user.name;
  const unpublished = data.attention.find((a) => a.kind === 'unpublished');
  const approval = data.attention.find((a) => a.kind === 'approval');

  return (
    <div className={s.page}>
      <header className={s.head}>
        <div className={s.headText}>
          <h1 className={s.title}>Dashboard</h1>
          <p className={s.sub}>
            {greeting(now)}, {firstName}. <time dateTime={now.toISOString()}>{formatLongDate(now)}</time>
          </p>
        </div>
        <nav className={s.quick} aria-label="Quick actions">
          <Link href="/admin/services/new" className={cx(btn.button, btn.primary)}>
            <Plus aria-hidden="true" strokeWidth={2} />
            New service
          </Link>
          <Link href="/admin/knowledge-centre/new" className={cx(btn.button, btn.secondary)}>
            <Plus aria-hidden="true" strokeWidth={2} />
            New article
          </Link>
          <Link href="/admin/faqs/new" className={cx(btn.button, btn.secondary)}>
            <Plus aria-hidden="true" strokeWidth={2} />
            New FAQ
          </Link>
          <Link href="/admin/media?upload=1" className={cx(btn.button, btn.secondary)}>
            <ImageUp aria-hidden="true" strokeWidth={1.75} />
            Upload image
          </Link>
        </nav>
      </header>

      <section className={s.status} aria-label="What needs attention">
        {data.attention.length === 0 ? (
          <p className={s.allClear}>
            <CircleCheck aria-hidden="true" strokeWidth={1.75} />
            Everything on the website matches your latest saved content.
          </p>
        ) : (
          <ul className={s.attention}>
            {unpublished && (
              <li>
                <span className={s.dot} data-tone="warning" aria-hidden="true" />
                <span>
                  <strong>{plural(unpublished.count, unpublished.label)}</strong> {unpublished.count === 1 ? 'has' : 'have'} saved edits that are not on the website yet.
                </span>
                <a href="#overview" className={s.attentionLink}>See where</a>
              </li>
            )}
            {approval && (
              <li>
                <span className={s.dot} data-tone="info" aria-hidden="true" />
                <span>
                  <strong>{plural(approval.count, approval.label)}</strong> {approval.count === 1 ? 'needs' : 'need'} professional approval before {approval.count === 1 ? 'it' : 'they'} can be published.
                </span>
                <Link href={approval.href} className={s.attentionLink}>Review</Link>
              </li>
            )}
          </ul>
        )}
      </section>

      <div className={s.columns}>
        <section className={s.panel} id="overview" aria-labelledby="overview-title">
          <div className={s.panelHead}>
            <h2 id="overview-title" className={s.panelTitle}>Website content</h2>
            <p className={s.panelNote}>Live items are visible on the website. Drafts and archived items are not.</p>
          </div>
          <div className={s.tableWrap} tabIndex={0} role="region" aria-labelledby="overview-title">
            <table className={s.table}>
              <thead>
                <tr>
                  <th scope="col">Content</th>
                  <th scope="col" className={s.num}>Live</th>
                  <th scope="col" className={s.num}>Draft</th>
                  <th scope="col" className={s.num}>Archived</th>
                  <th scope="col" className={s.num}>Unpublished<br />edits</th>
                  <th scope="col"><span className="a-sr-only">Open</span></th>
                </tr>
              </thead>
              <tbody>
                {data.modules.map((m) => {
                  const meta = MODULES[m.key];
                  const Icon = meta.icon;
                  return (
                    <tr key={m.key}>
                      <th scope="row">
                        <span className={s.rowName}>
                          <Icon className={s.rowIcon} aria-hidden="true" strokeWidth={1.75} />
                          <span>
                            {meta.label}
                            {m.extra && <span className={s.rowExtra}>{m.key === 'articles' ? 'Knowledge Centre · ' : ''}{plural(m.extra.value, 'category', 'categories')}</span>}
                          </span>
                        </span>
                      </th>
                      <td className={s.num} data-label="Live"><Count value={m.counts.published} tone="live" /></td>
                      <td className={s.num} data-label="Draft"><Count value={m.counts.draft} /></td>
                      <td className={s.num} data-label="Archived"><Count value={m.counts.archived} /></td>
                      <td className={s.num} data-label="Unpublished edits"><Count value={m.counts.pendingChanges} tone="pending" /></td>
                      <td className={s.open}>
                        <Link href={meta.href} className={s.openLink} aria-label={`Manage ${meta.label}`}>
                          Manage
                          <ArrowRight aria-hidden="true" strokeWidth={1.75} />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className={s.mediaRow}>
            <Images className={s.rowIcon} aria-hidden="true" strokeWidth={1.75} />
            <span>
              Media Library: <strong>{plural(data.media.count, 'image')}</strong>
              {data.media.count > 0 && <span className={s.rowExtra}>{formatBytes(data.media.bytes)} stored</span>}
            </span>
            <Link href="/admin/media" className={s.openLink}>
              Open
              <ArrowRight aria-hidden="true" strokeWidth={1.75} />
            </Link>
          </div>
        </section>

        <section className={s.panel} aria-labelledby="activity-title">
          <div className={s.panelHead}>
            <h2 id="activity-title" className={s.panelTitle}>Recent activity</h2>
            <p className={s.panelNote}>Times are Sri Lanka time.</p>
          </div>
          {data.activity.length === 0 ? (
            <p className={s.empty}>Nothing has been recorded yet. Every sign-in, edit and publication will be listed here.</p>
          ) : (
            <ol className={s.activity}>
              {data.activity.map((a) => {
                const Icon = ACTION_ICON[a.action];
                return (
                  <li key={a.id} className={s.event}>
                    <span className={s.eventIcon} data-tone={ACTION_TONE[a.action] ?? 'neutral'} aria-hidden="true">
                      <Icon strokeWidth={1.75} />
                    </span>
                    <div className={s.eventBody}>
                      <p className={s.eventTitle}>
                        {ACTION_LABEL[a.action]}
                        {a.entityLabel && a.entityType !== 'ACCOUNT' && <> <span className={s.eventEntity}>{a.entityLabel}</span></>}
                      </p>
                      <p className={s.eventMeta}>
                        {a.entityType && a.entityType !== 'ACCOUNT' && <>{ENTITY_LABEL[a.entityType]} · </>}
                        {a.summary !== ACTION_LABEL[a.action] && <>{a.summary} · </>}
                        {a.actorName}
                      </p>
                    </div>
                    <time className={s.eventTime} dateTime={a.createdAt.toISOString()} title={formatDateTime(a.createdAt)}>
                      {formatRelative(a.createdAt, now)}
                    </time>
                  </li>
                );
              })}
            </ol>
          )}
          <div className={s.panelFoot}>
            <Link href="/admin/activity" className={s.openLink}>
              Full activity log
              <ArrowRight aria-hidden="true" strokeWidth={1.75} />
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
