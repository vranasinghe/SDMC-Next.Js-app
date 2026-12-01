import { Plus } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { MoveButtons } from '@/components/admin/ui/ListControls';
import { PageHeader, Tabs } from '@/components/admin/ui/PageHeader';
import btn from '@/components/admin/ui/button.module.css';
import { cx } from '@/components/admin/ui/cx';
import page from '@/components/admin/ui/page.module.css';
import t from '@/components/admin/ui/table.module.css';
import { requireAdmin } from '@/server/auth/session';
import { db } from '@/server/db/client';
import { listCategories } from '@/server/content/services';
import { moveCategoryAction } from '../actions';
import { SERVICE_TABS } from '../tabs';

export const metadata: Metadata = { title: 'Service categories' };

export default async function CategoriesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const categories = await listCategories(db());

  return (
    <div className={page.page}>
      <PageHeader
        title="Services"
        description="Categories group the services on the website. They are live records: changes apply immediately."
        actions={(
          <Link href="/admin/services/categories/new" className={cx(btn.button, btn.primary)}>
            <Plus aria-hidden="true" strokeWidth={2} />
            New category
          </Link>
        )}
      />
      <Tabs items={SERVICE_TABS} current="/admin/services/categories" label="Services sections" />
      {sp.deleted && <p className={page.note} role="status">The category was deleted.</p>}

      <section className={page.panel} aria-label="Category list">
        <p className={t.summary}>{categories.length === 1 ? '1 category' : `${categories.length} categories`} in website order. A category appears on the website once it has a published service.</p>
        {categories.length === 0 ? (
          <div className={page.empty}>
            <strong>No categories yet</strong>
            <p>Create a category before adding services.</p>
            <Link href="/admin/services/categories/new" className={cx(btn.button, btn.primary)}>Create the first category</Link>
          </div>
        ) : (
          <div className={t.wrap}>
            <table className={t.table}>
              <thead>
                <tr>
                  <th scope="col" className={t.shrink}><span className="a-sr-only">Order</span></th>
                  <th scope="col" className={t.shrink}><span className="a-sr-only">Icon</span></th>
                  <th scope="col">Category</th>
                  <th scope="col">Short title</th>
                  <th scope="col" className={t.end}>Services</th>
                </tr>
              </thead>
              <tbody>
                {categories.map((c, i) => (
                  <tr key={c.id}>
                    <td className={t.shrink} data-label="Order">
                      <MoveButtons label={c.title} up={i > 0 ? moveCategoryAction.bind(null, c.id, 'up') : undefined} down={i < categories.length - 1 ? moveCategoryAction.bind(null, c.id, 'down') : undefined} />
                    </td>
                    <td className={t.shrink}><span className={t.iconCell} aria-hidden="true"><i className={`bi ${c.icon}`} /></span></td>
                    <td className={t.wide}>
                      <div className={t.primary}>
                        <Link href={`/admin/services/categories/${c.id}`} className={t.primaryLink}>{c.title}</Link>
                        <span className={t.secondary}>/services#{c.slug}</span>
                      </div>
                    </td>
                    <td className={t.muted} data-label="Short title">{c.shortTitle}</td>
                    <td className={cx(t.end, t.muted)} data-label="Services">
                      <Link href={`/admin/services?category=${c.id}`} className={t.primaryLink}>{c._count.services}</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
