import { Plus } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ListFilters, parseQuery, parseStatus } from '@/components/admin/ui/ListControls';
import { PageHeader, Tabs } from '@/components/admin/ui/PageHeader';
import { Badge, StatusBadge } from '@/components/admin/ui/StatusBadge';
import btn from '@/components/admin/ui/button.module.css';
import { cx } from '@/components/admin/ui/cx';
import page from '@/components/admin/ui/page.module.css';
import t from '@/components/admin/ui/table.module.css';
import { formatRelative } from '@/lib/admin/time';
import { requireAdmin } from '@/server/auth/session';
import { db } from '@/server/db/client';
import { listArticleCategories, listArticles } from '@/server/content/articles';
import { KC_TABS } from './tabs';

export const metadata: Metadata = { title: 'Knowledge Centre' };

export default async function ArticlesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const q = parseQuery(sp.q);
  const status = parseStatus(sp.status);
  const categories = await listArticleCategories(db());
  const categoryId = typeof sp.category === 'string' && categories.some((c) => c.id === sp.category) ? sp.category : '';
  const articles = await listArticles(db(), { q, status: status || undefined, categoryId: categoryId || undefined });
  const filtered = Boolean(q || status || categoryId);
  const now = new Date();

  return (
    <div className={page.page}>
      <PageHeader
        title="Knowledge Centre"
        description="Articles and guides. Each one needs a named reviewer and professional approval before it can be published."
        actions={categories.length > 0 && (
          <Link href="/admin/knowledge-centre/new" className={cx(btn.button, btn.primary)}>
            <Plus aria-hidden="true" strokeWidth={2} />
            New article
          </Link>
        )}
      />
      <Tabs items={KC_TABS} current="/admin/knowledge-centre" label="Knowledge Centre sections" />

      <section className={page.panel} aria-label="Article list">
        <ListFilters
          action="/admin/knowledge-centre"
          q={q}
          status={status}
          searchLabel="Search title or excerpt"
          selects={[{ name: 'category', label: 'Category', value: categoryId, options: [{ value: '', label: 'All categories' }, ...categories.map((c) => ({ value: c.id, label: c.title }))] }]}
        />
        <p className={t.summary} aria-live="polite">
          {articles.length === 1 ? '1 article' : `${articles.length} articles`}
          {filtered ? ' match the filters.' : ', most recently saved first.'}
        </p>

        {categories.length === 0 ? (
          <div className={page.empty}>
            <strong>Create a category first</strong>
            <p>Every article belongs to a category.</p>
            <Link href="/admin/knowledge-centre/categories/new" className={cx(btn.button, btn.primary)}>Create a category</Link>
          </div>
        ) : articles.length === 0 ? (
          <div className={page.empty}>
            <strong>{filtered ? 'No articles match these filters' : 'No articles yet'}</strong>
            {filtered
              ? <Link href="/admin/knowledge-centre" className={cx(btn.button, btn.secondary)}>Clear filters</Link>
              : <Link href="/admin/knowledge-centre/new" className={cx(btn.button, btn.primary)}>Write the first article</Link>}
          </div>
        ) : (
          <div className={t.wrap}>
            <table className={t.table}>
              <thead>
                <tr>
                  <th scope="col">Article</th>
                  <th scope="col">Category</th>
                  <th scope="col">Approval</th>
                  <th scope="col">Status</th>
                  <th scope="col">Last saved</th>
                </tr>
              </thead>
              <tbody>
                {articles.map((a) => (
                  <tr key={a.id}>
                    <td className={t.wide}>
                      <div className={t.primary}>
                        <Link href={`/admin/knowledge-centre/${a.id}`} className={t.primaryLink}>{a.title}</Link>
                        <span className={t.secondary}>/articles/{a.slug}</span>
                      </div>
                    </td>
                    <td className={t.muted} data-label="Category">{a.category.title}</td>
                    <td data-label="Approval">{a.approved ? <Badge tone="success">Approved</Badge> : <Badge tone="warning">Not approved</Badge>}</td>
                    <td data-label="Status"><StatusBadge status={a.status} hasUnpublishedChanges={a.hasUnpublishedChanges} /></td>
                    <td className={t.muted} data-label="Last saved"><time dateTime={a.updatedAt.toISOString()}>{formatRelative(a.updatedAt, now)}</time></td>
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
