import { Plus } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ListFilters, MoveButtons, parseQuery, parseStatus } from '@/components/admin/ui/ListControls';
import { PageHeader, Tabs } from '@/components/admin/ui/PageHeader';
import { Badge, StatusBadge } from '@/components/admin/ui/StatusBadge';
import btn from '@/components/admin/ui/button.module.css';
import { cx } from '@/components/admin/ui/cx';
import page from '@/components/admin/ui/page.module.css';
import t from '@/components/admin/ui/table.module.css';
import { formatRelative } from '@/lib/admin/time';
import { requireAdmin } from '@/server/auth/session';
import { db } from '@/server/db/client';
import { listCategories, listServices } from '@/server/content/services';
import { moveServiceAction } from './actions';
import { SERVICE_TABS } from './tabs';

export const metadata: Metadata = { title: 'Services' };

export default async function ServicesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const q = parseQuery(sp.q);
  const status = parseStatus(sp.status);
  const categories = await listCategories(db());
  const categoryId = typeof sp.category === 'string' && categories.some((c) => c.id === sp.category) ? sp.category : '';
  const services = await listServices(db(), { q, status: status || undefined, categoryId: categoryId || undefined });
  const filtered = Boolean(q || status || categoryId);
  const now = new Date();

  return (
    <div className={page.page}>
      <PageHeader
        title="Services"
        description="The service pages of the website. Drafts stay private until you publish them."
        actions={categories.length > 0 && (
          <Link href="/admin/services/new" className={cx(btn.button, btn.primary)}>
            <Plus aria-hidden="true" strokeWidth={2} />
            New service
          </Link>
        )}
      />
      <Tabs items={SERVICE_TABS} current="/admin/services" label="Services sections" />

      <section className={page.panel} aria-label="Service list">
        <ListFilters
          action="/admin/services"
          q={q}
          status={status}
          searchLabel="Search title or address"
          selects={[{ name: 'category', label: 'Category', value: categoryId, options: [{ value: '', label: 'All categories' }, ...categories.map((c) => ({ value: c.id, label: c.title }))] }]}
        />
        <p className={t.summary} aria-live="polite">
          {services.length === 1 ? '1 service' : `${services.length} services`}
          {filtered ? ' match the filters.' : ' in website order. Use the arrows to change the order.'}
        </p>

        {categories.length === 0 ? (
          <div className={page.empty}>
            <strong>Create a category first</strong>
            <p>Every service belongs to a category, which groups it on the website.</p>
            <Link href="/admin/services/categories/new" className={cx(btn.button, btn.primary)}>New category</Link>
          </div>
        ) : services.length === 0 ? (
          <div className={page.empty}>
            <strong>{filtered ? 'No services match these filters' : 'No services yet'}</strong>
            {filtered
              ? <Link href="/admin/services" className={cx(btn.button, btn.secondary)}>Clear filters</Link>
              : <Link href="/admin/services/new" className={cx(btn.button, btn.primary)}>Create the first service</Link>}
          </div>
        ) : (
          <div className={t.wrap}>
            <table className={t.table}>
              <thead>
                <tr>
                  {!filtered && <th scope="col" className={t.shrink}><span className="a-sr-only">Order</span></th>}
                  <th scope="col" className={t.shrink}>No.</th>
                  <th scope="col">Service</th>
                  <th scope="col">Category</th>
                  <th scope="col">Status</th>
                  <th scope="col">Last saved</th>
                </tr>
              </thead>
              <tbody>
                {services.map((s, i) => {
                  const canUp = i > 0 && s.status !== 'ARCHIVED';
                  const canDown = i < services.length - 1 && s.status !== 'ARCHIVED';
                  return (
                    <tr key={s.id}>
                      {!filtered && (
                        <td className={t.shrink} data-label="Order">
                          <MoveButtons label={s.title} up={canUp ? moveServiceAction.bind(null, s.id, 'up') : undefined} down={canDown ? moveServiceAction.bind(null, s.id, 'down') : undefined} />
                        </td>
                      )}
                      <td className={cx(t.shrink, t.number)} data-label="No.">{s.number}</td>
                      <td className={t.wide}>
                        <div className={t.primary}>
                          <Link href={`/admin/services/${s.id}`} className={t.primaryLink}>{s.title}</Link>
                          <span className={t.secondary}>/services/{s.slug}</span>
                        </div>
                      </td>
                      <td className={t.muted} data-label="Category">{s.category.title}</td>
                      <td data-label="Status">
                        <div className={t.stack}>
                          <StatusBadge status={s.status} hasUnpublishedChanges={s.hasUnpublishedChanges} />
                          {s.approvalStatus !== 'approved' && s.status !== 'ARCHIVED' && <Badge tone="info">Awaiting sign-off</Badge>}
                        </div>
                      </td>
                      <td className={t.muted} data-label="Last saved"><time dateTime={s.updatedAt.toISOString()}>{formatRelative(s.updatedAt, now)}</time></td>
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
