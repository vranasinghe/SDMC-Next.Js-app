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
import { listFaqs } from '@/server/content/faqs';
import { moveFaqAction } from './actions';
import { GENERAL, faqPlacementOptions } from './options';
import s from './faqs.module.css';

export const metadata: Metadata = { title: 'FAQs' };

type Faq = Awaited<ReturnType<typeof listFaqs>>[number];

export default async function FaqsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const q = parseQuery(sp.q);
  const status = parseStatus(sp.status);
  const placements = await faqPlacementOptions(db());
  const group = typeof sp.group === 'string' && placements.some((p) => p.value === sp.group) ? sp.group : '';
  const faqs = await listFaqs(db(), { q, status: status || undefined, serviceId: group || undefined });
  const filtered = Boolean(q || status || group);
  const orderable = !q && !status;
  const now = new Date();

  // Group in list order (general first, then by service), keeping each group's website order.
  const groups = new Map<string, { title: string; items: Faq[] }>();
  for (const f of faqs) {
    const key = f.serviceId ?? GENERAL;
    if (!groups.has(key)) groups.set(key, { title: f.service ? `Service: ${f.service.title}` : 'General (homepage)', items: [] });
    groups.get(key)!.items.push(f);
  }

  const rank = (key: string) => { const i = placements.findIndex((p) => p.value === key); return i < 0 ? placements.length : i; };

  return (
    <div className={page.page}>
      <PageHeader
        title="FAQs"
        description="Frequently asked questions for the homepage and for individual service pages."
        actions={(
          <Link href={group && group !== GENERAL ? `/admin/faqs/new?service=${group}` : '/admin/faqs/new'} className={cx(btn.button, btn.primary)}>
            <Plus aria-hidden="true" strokeWidth={2} />
            New FAQ
          </Link>
        )}
      />

      <section className={page.panel} aria-label="FAQ list">
        <ListFilters
          action="/admin/faqs"
          q={q}
          status={status}
          searchLabel="Search question or answer"
          selects={[{ name: 'group', label: 'Shown on', value: group, options: [{ value: '', label: 'Everywhere' }, ...placements.map((p) => ({ value: p.value, label: p.label }))] }]}
        />
        <p className={t.summary} aria-live="polite">
          {faqs.length === 1 ? '1 FAQ' : `${faqs.length} FAQs`}
          {filtered ? ' match the filters.' : ''}
          {orderable && faqs.length > 1 ? ' Use the arrows to change the order within each group.' : ''}
        </p>

        {faqs.length === 0 ? (
          <div className={page.empty}>
            <strong>{filtered ? 'No FAQs match these filters' : 'No FAQs yet'}</strong>
            {filtered
              ? <Link href="/admin/faqs" className={cx(btn.button, btn.secondary)}>Clear filters</Link>
              : <Link href="/admin/faqs/new" className={cx(btn.button, btn.primary)}>Add the first FAQ</Link>}
          </div>
        ) : (
          [...groups.entries()].sort(([a], [b]) => rank(a) - rank(b)).map(([key, g]) => (
            <div key={key} className={s.group}>
              <h2 className={s.groupTitle} id={`group-${key}`}>{g.title} <span className={s.count}>{g.items.length}</span></h2>
              <div className={t.wrap}>
                <table className={t.table} aria-labelledby={`group-${key}`}>
                  <thead>
                    <tr>
                      {orderable && <th scope="col" className={t.shrink}><span className="a-sr-only">Order</span></th>}
                      <th scope="col">Question</th>
                      <th scope="col">Status</th>
                      <th scope="col">Last saved</th>
                    </tr>
                  </thead>
                  <tbody>
                    {g.items.map((f, n) => {
                      const movable = f.status !== 'ARCHIVED';
                      return (
                        <tr key={f.id}>
                          {orderable && (
                            <td className={t.shrink} data-label="Order">
                              <MoveButtons label={f.question} up={movable && n > 0 ? moveFaqAction.bind(null, f.id, 'up') : undefined} down={movable && n < g.items.length - 1 ? moveFaqAction.bind(null, f.id, 'down') : undefined} />
                            </td>
                          )}
                          <td className={t.wide}>
                            <div className={t.primary}>
                              <Link href={`/admin/faqs/${f.id}`} className={t.primaryLink}>{f.question}</Link>
                              <span className={cx(t.secondary, s.answer)}>{f.answer}</span>
                            </div>
                          </td>
                          <td data-label="Status"><StatusBadge status={f.status} hasUnpublishedChanges={f.hasUnpublishedChanges} /></td>
                          <td className={t.muted} data-label="Last saved"><time dateTime={f.updatedAt.toISOString()}>{formatRelative(f.updatedAt, now)}</time></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
