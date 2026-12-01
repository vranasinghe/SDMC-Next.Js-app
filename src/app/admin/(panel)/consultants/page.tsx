import { Plus } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ListFilters, MoveButtons, parseQuery, parseStatus } from '@/components/admin/ui/ListControls';
import { PageHeader } from '@/components/admin/ui/PageHeader';
import { StatusBadge } from '@/components/admin/ui/StatusBadge';
import btn from '@/components/admin/ui/button.module.css';
import { cx } from '@/components/admin/ui/cx';
import page from '@/components/admin/ui/page.module.css';
import t from '@/components/admin/ui/table.module.css';
import { formatRelative } from '@/lib/admin/time';
import { requireAdmin } from '@/server/auth/session';
import { db } from '@/server/db/client';
import { listConsultants } from '@/server/content/consultants';
import { moveConsultantAction } from './actions';

export const metadata: Metadata = { title: 'Consultants' };

export default async function ConsultantsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const q = parseQuery(sp.q);
  const status = parseStatus(sp.status);
  const consultants = await listConsultants(db(), { q, status: status || undefined });
  const filtered = Boolean(q || status);
  const now = new Date();

  return (
    <div className={page.page}>
      <PageHeader
        title="Consultants"
        description="The consultant profiles shown on the About page."
        actions={(
          <Link href="/admin/consultants/new" className={cx(btn.button, btn.primary)}>
            <Plus aria-hidden="true" strokeWidth={2} />
            New consultant
          </Link>
        )}
      />

      <section className={page.panel} aria-label="Consultant list">
        <ListFilters action="/admin/consultants" q={q} status={status} searchLabel="Search name or designation" />
        <p className={t.summary} aria-live="polite">
          {consultants.length === 1 ? '1 consultant' : `${consultants.length} consultants`}
          {filtered ? ' match the filters.' : ' in website order. Changes to the order apply immediately.'}
        </p>
        {consultants.length === 0 ? (
          <div className={page.empty}>
            <strong>{filtered ? 'No consultants match these filters' : 'No consultants yet'}</strong>
            {filtered
              ? <Link href="/admin/consultants" className={cx(btn.button, btn.secondary)}>Clear filters</Link>
              : <Link href="/admin/consultants/new" className={cx(btn.button, btn.primary)}>Add the first consultant</Link>}
          </div>
        ) : (
          <div className={t.wrap}>
            <table className={t.table}>
              <thead>
                <tr>
                  {!filtered && <th scope="col" className={t.shrink}><span className="a-sr-only">Order</span></th>}
                  <th scope="col">Consultant</th>
                  <th scope="col">Portrait</th>
                  <th scope="col">Status</th>
                  <th scope="col">Last saved</th>
                </tr>
              </thead>
              <tbody>
                {consultants.map((c, n) => {
                  const movable = c.status !== 'ARCHIVED';
                  return (
                    <tr key={c.id}>
                      {!filtered && (
                        <td className={t.shrink} data-label="Order">
                          <MoveButtons label={c.name} up={movable && n > 0 ? moveConsultantAction.bind(null, c.id, 'up') : undefined} down={movable && n < consultants.length - 1 ? moveConsultantAction.bind(null, c.id, 'down') : undefined} />
                        </td>
                      )}
                      <td className={t.wide}>
                        <div className={t.primary}>
                          <Link href={`/admin/consultants/${c.id}`} className={t.primaryLink}>{c.name}</Link>
                          <span className={t.secondary}>{c.designation || 'No designation yet'}</span>
                        </div>
                      </td>
                      <td className={t.muted} data-label="Portrait">{c.portraitMedia ? 'Approved photo' : 'Placeholder'}</td>
                      <td data-label="Status"><StatusBadge status={c.status} hasUnpublishedChanges={c.hasUnpublishedChanges} /></td>
                      <td className={t.muted} data-label="Last saved"><time dateTime={c.updatedAt.toISOString()}>{formatRelative(c.updatedAt, now)}</time></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
