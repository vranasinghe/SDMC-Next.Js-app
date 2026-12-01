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
import { listIndustries } from '@/server/content/industries';
import { moveIndustryAction } from './actions';

export const metadata: Metadata = { title: 'Industries' };

export default async function IndustriesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const q = parseQuery(sp.q);
  const status = parseStatus(sp.status);
  const industries = await listIndustries(db(), { q, status: status || undefined });
  const filtered = Boolean(q || status);
  const now = new Date();

  return (
    <div className={page.page}>
      <PageHeader
        title="Industries"
        description="The sectors shown on the Industries page, each linked to the services that fit it."
        actions={(
          <Link href="/admin/industries/new" className={cx(btn.button, btn.primary)}>
            <Plus aria-hidden="true" strokeWidth={2} />
            New industry
          </Link>
        )}
      />

      <section className={page.panel} aria-label="Industry list">
        <ListFilters action="/admin/industries" q={q} status={status} searchLabel="Search name" />
        <p className={t.summary} aria-live="polite">
          {industries.length === 1 ? '1 industry' : `${industries.length} industries`}
          {filtered ? ' match the filters.' : ' in website order. Use the arrows to change the order.'}
        </p>
        {industries.length === 0 ? (
          <div className={page.empty}>
            <strong>{filtered ? 'No industries match these filters' : 'No industries yet'}</strong>
            {filtered
              ? <Link href="/admin/industries" className={cx(btn.button, btn.secondary)}>Clear filters</Link>
              : <Link href="/admin/industries/new" className={cx(btn.button, btn.primary)}>Create the first industry</Link>}
          </div>
        ) : (
          <div className={t.wrap}>
            <table className={t.table}>
              <thead>
                <tr>
                  {!filtered && <th scope="col" className={t.shrink}><span className="a-sr-only">Order</span></th>}
                  <th scope="col" className={t.shrink}><span className="a-sr-only">Icon</span></th>
                  <th scope="col">Industry</th>
                  <th scope="col" className={t.end}>Services</th>
                  <th scope="col">Status</th>
                  <th scope="col">Last saved</th>
                </tr>
              </thead>
              <tbody>
                {industries.map((i, n) => {
                  const movable = i.status !== 'ARCHIVED';
                  return (
                    <tr key={i.id}>
                      {!filtered && (
                        <td className={t.shrink} data-label="Order">
                          <MoveButtons label={i.title} up={movable && n > 0 ? moveIndustryAction.bind(null, i.id, 'up') : undefined} down={movable && n < industries.length - 1 ? moveIndustryAction.bind(null, i.id, 'down') : undefined} />
                        </td>
                      )}
                      <td className={t.shrink}><span className={t.iconCell} aria-hidden="true"><i className={`bi ${i.icon}`} /></span></td>
                      <td className={t.wide}>
                        <div className={t.primary}>
                          <Link href={`/admin/industries/${i.id}`} className={t.primaryLink}>{i.title}</Link>
                          <span className={t.secondary}>{i.slug}</span>
                        </div>
                      </td>
                      <td className={cx(t.end, t.muted)} data-label="Services">{i._count.services}</td>
                      <td data-label="Status"><StatusBadge status={i.status} hasUnpublishedChanges={i.hasUnpublishedChanges} /></td>
                      <td className={t.muted} data-label="Last saved"><time dateTime={i.updatedAt.toISOString()}>{formatRelative(i.updatedAt, now)}</time></td>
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
