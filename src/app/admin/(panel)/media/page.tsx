import type { Metadata } from 'next';
import Link from 'next/link';
import { parseQuery } from '@/components/admin/ui/ListControls';
import { PageHeader } from '@/components/admin/ui/PageHeader';
import btn from '@/components/admin/ui/button.module.css';
import { cx } from '@/components/admin/ui/cx';
import page from '@/components/admin/ui/page.module.css';
import t from '@/components/admin/ui/table.module.css';
import { formatBytes } from '@/lib/admin/format';
import { requireAdmin } from '@/server/auth/session';
import { db } from '@/server/db/client';
import { listMedia } from '@/server/content/media';
import { mediaPath } from '@/server/storage/media-url';
import { UploadForm } from './UploadForm';
import s from './media.module.css';

export const metadata: Metadata = { title: 'Media Library' };

export default async function MediaPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const q = parseQuery(sp.q);
  const requested = typeof sp.page === 'string' ? Number.parseInt(sp.page, 10) : 1;
  const { items, total, page: current, pages } = await listMedia(db(), { q, page: Number.isFinite(requested) ? Math.min(requested, 1000) : 1 });
  const link = (p: number) => `/admin/media?${new URLSearchParams({ ...(q ? { q } : {}), page: String(p) })}`;

  return (
    <div className={page.page}>
      <PageHeader title="Media Library" description="Images for services, industries, consultants and articles. Visitors see an image only once published content uses it." />
      {sp.deleted && <p className={page.note} role="status">The image was deleted.</p>}

      <section className={page.panel} aria-labelledby="upload-title">
        <h2 id="upload-title" className="a-sr-only">Upload an image</h2>
        <UploadForm />
      </section>

      <section className={page.panel} aria-label="Images">
        <form className={t.toolbar} action="/admin/media" method="get" role="search">
          <div className={cx(t.filter, t.search)}>
            <label htmlFor="filter-q">Search file name or alternative text</label>
            <input id="filter-q" name="q" type="search" className={t.input} defaultValue={q} maxLength={100} />
          </div>
          <div className={t.filter}>
            <button type="submit" className={cx(btn.button, btn.secondary)}>Search</button>
          </div>
        </form>
        <p className={t.summary} aria-live="polite">{total === 1 ? '1 image' : `${total} images`}{q ? ' match the search.' : ', newest first.'}</p>

        {items.length === 0 ? (
          <div className={page.empty}>
            <strong>{q ? 'No images match this search' : 'No images yet'}</strong>
            {q ? <Link href="/admin/media" className={cx(btn.button, btn.secondary)}>Clear search</Link> : <p>Upload the first image above.</p>}
          </div>
        ) : (
          <ul className={s.grid}>
            {items.map((m) => (
              <li key={m.id} className={s.card}>
                <div className={s.thumb}><img src={`/${mediaPath(m)}`} alt="" loading="lazy" width={m.width} height={m.height} /></div>
                <div className={s.meta}>
                  <Link href={`/admin/media/${m.id}`} className={s.name}>{m.originalFilename}</Link>
                  <span className={s.small}>{m.width}×{m.height} · {formatBytes(m.byteSize)}</span>
                  {!m.altText && <span className={s.noAlt}>No default alternative text</span>}
                </div>
              </li>
            ))}
          </ul>
        )}

        {pages > 1 && (
          <nav className={s.pager} aria-label="Pages">
            <span>Page {current} of {pages}</span>
            <span>
              {current > 1 && <Link href={link(current - 1)} className={cx(btn.button, btn.secondary)}>Previous</Link>}{' '}
              {current < pages && <Link href={link(current + 1)} className={cx(btn.button, btn.secondary)}>Next</Link>}
            </span>
          </nav>
        )}
      </section>
    </div>
  );
}
