import type { Metadata } from 'next';
import Link from 'next/link';
import { ACTION_ICON, ACTION_LABEL, ACTION_TONE, ENTITY_LABEL } from '@/components/admin/activity';
import { PageHeader } from '@/components/admin/ui/PageHeader';
import btn from '@/components/admin/ui/button.module.css';
import { cx } from '@/components/admin/ui/cx';
import page from '@/components/admin/ui/page.module.css';
import t from '@/components/admin/ui/table.module.css';
import type { ActivityAction, ContentType } from '@/generated/prisma/enums';
import { formatDateTime } from '@/lib/admin/time';
import { listActivity, parseActivityFilters } from '@/server/admin/activity-log';
import { requireAdmin } from '@/server/auth/session';
import { db } from '@/server/db/client';
import d from '../dashboard.module.css';
import s from './activity.module.css';

export const metadata: Metadata = { title: 'Activity Log' };

export default async function ActivityPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const f = parseActivityFilters(await searchParams);
  const { items, total, page: current, pages } = await listActivity(db(), f);
  const filtered = Boolean(f.action || f.type || f.from || f.to);
  const query = { ...(f.action ? { action: f.action } : {}), ...(f.type ? { type: f.type } : {}), ...(f.from ? { from: f.from } : {}), ...(f.to ? { to: f.to } : {}) };
  const link = (p: number) => `/admin/activity?${new URLSearchParams({ ...query, page: String(p) })}`;

  return (
    <div className={page.page}>
      <PageHeader title="Activity Log" description="Every sign-in, edit, publication and upload, newest first. Entries cannot be edited or deleted. Times are Sri Lanka time." />

      <section className={page.panel} aria-label="Activity">
        <form className={t.toolbar} action="/admin/activity" method="get" role="search">
          <div className={t.filter}>
            <label htmlFor="filter-action">What happened</label>
            <select id="filter-action" name="action" className={t.select} defaultValue={f.action ?? ''}>
              <option value="">Anything</option>
              {(Object.keys(ACTION_LABEL) as ActivityAction[]).map((a) => <option key={a} value={a}>{ACTION_LABEL[a]}</option>)}
            </select>
          </div>
          <div className={t.filter}>
            <label htmlFor="filter-type">Content</label>
            <select id="filter-type" name="type" className={t.select} defaultValue={f.type ?? ''}>
              <option value="">Any content</option>
              {(Object.keys(ENTITY_LABEL) as ContentType[]).map((c) => <option key={c} value={c}>{ENTITY_LABEL[c]}</option>)}
            </select>
          </div>
          <div className={t.filter}>
            <label htmlFor="filter-from">From</label>
            <input id="filter-from" name="from" type="date" className={t.input} defaultValue={f.from ?? ''} />
          </div>
          <div className={t.filter}>
            <label htmlFor="filter-to">To</label>
            <input id="filter-to" name="to" type="date" className={t.input} defaultValue={f.to ?? ''} />
          </div>
          <div className={t.toolbarActions}>
            <button type="submit" className={cx(btn.button, btn.secondary)}>Filter</button>
            {filtered && <Link href="/admin/activity" className={cx(btn.button, btn.ghost)}>Clear</Link>}
          </div>
        </form>
        <p className={t.summary} aria-live="polite">{total === 1 ? '1 entry' : `${total} entries`}{filtered ? ' match the filters.' : '.'}</p>

        {items.length === 0 ? (
          <div className={page.empty}>
            <strong>{filtered ? 'Nothing matches these filters' : 'Nothing has been recorded yet'}</strong>
            {filtered && <Link href="/admin/activity" className={cx(btn.button, btn.secondary)}>Clear filters</Link>}
          </div>
        ) : (
          <ol className={cx(d.activity, s.list)} aria-label="Activity entries">
            {items.map((a) => {
              const Icon = ACTION_ICON[a.action];
              return (
                <li key={a.id} className={d.event}>
                  <span className={d.eventIcon} data-tone={ACTION_TONE[a.action] ?? 'neutral'} aria-hidden="true">
                    <Icon strokeWidth={1.75} />
                  </span>
                  <div className={d.eventBody}>
                    <p className={d.eventTitle}>
                      {ACTION_LABEL[a.action]}
                      {a.entityLabel && a.entityType !== 'ACCOUNT' && <> <span className={d.eventEntity}>{a.entityLabel}</span></>}
                    </p>
                    <p className={d.eventMeta}>
                      {a.entityType && a.entityType !== 'ACCOUNT' && <>{ENTITY_LABEL[a.entityType]} · </>}
                      {a.summary !== ACTION_LABEL[a.action] && <>{a.summary} · </>}
                      {a.actorName}
                    </p>
                  </div>
                  <time className={d.eventTime} dateTime={a.createdAt.toISOString()}>{formatDateTime(a.createdAt)}</time>
                </li>
              );
            })}
          </ol>
        )}

        {pages > 1 && (
          <nav className={s.pager} aria-label="Pages">
            <span>Page {current} of {pages}</span>
            <span>
              {current > 1 && <Link href={link(current - 1)} className={cx(btn.button, btn.secondary)}>Newer</Link>}{' '}
              {current < pages && <Link href={link(current + 1)} className={cx(btn.button, btn.secondary)}>Older</Link>}
            </span>
          </nav>
        )}
      </section>
    </div>
  );
}
