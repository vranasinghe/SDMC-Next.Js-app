import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PageHeader } from '@/components/admin/ui/PageHeader';
import { Badge } from '@/components/admin/ui/StatusBadge';
import { cx } from '@/components/admin/ui/cx';
import page from '@/components/admin/ui/page.module.css';
import { formatBytes } from '@/lib/admin/format';
import { formatDateTime } from '@/lib/admin/time';
import { requireAdmin } from '@/server/auth/session';
import { db } from '@/server/db/client';
import { isPublicMedia, mediaUsage } from '@/server/content/media';
import { mediaPath } from '@/server/storage/media-url';
import { AltEditor, DeleteImage } from '../MediaTools';
import s from '../media.module.css';

type Params = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  await requireAdmin();
  const { id } = await params;
  const m = await db().mediaAsset.findUnique({ where: { id }, select: { originalFilename: true } });
  return { title: m ? `${m.originalFilename} · Media Library` : 'Image not found' };
}

export default async function MediaDetailPage({ params, searchParams }: Params) {
  await requireAdmin();
  const { id } = await params;
  const sp = await searchParams;
  const m = await db().mediaAsset.findUnique({ where: { id }, include: { createdBy: { select: { name: true } } } });
  if (!m) notFound();
  const [uses, visible] = await Promise.all([mediaUsage(db(), id), isPublicMedia(db(), id)]);

  return (
    <div className={page.page}>
      <PageHeader title={m.originalFilename} back={{ href: '/admin/media', label: 'Media Library' }} />
      {sp.uploaded && <p className={page.note} role="status">Image uploaded. Choose it from any image field, or add default alternative text below.</p>}
      {sp.duplicate && <p className={page.note} role="status">This image is already in the Media Library, so the existing copy is shown.</p>}

      <div className={s.detail}>
        <div className={s.preview}>
          <img src={`/${mediaPath(m)}`} alt={m.altText} width={m.width} height={m.height} />
        </div>
        <div className={s.side}>
          <section className={cx(page.panel, s.box)} aria-labelledby="facts-title">
            <h2 id="facts-title" className="a-sr-only">Details</h2>
            <dl className={s.facts}>
              <dt>Visibility</dt><dd>{visible ? <Badge tone="success">On the website</Badge> : <Badge tone="muted">Admin only</Badge>}</dd>
              <dt>Size</dt><dd>{m.width}×{m.height} pixels · {formatBytes(m.byteSize)}</dd>
              <dt>Type</dt><dd>{m.mimeType.replace('image/', '').toUpperCase()}</dd>
              <dt>Uploaded</dt><dd><time dateTime={m.createdAt.toISOString()}>{formatDateTime(m.createdAt)}</time>{m.createdBy ? ` by ${m.createdBy.name}` : ''}</dd>
            </dl>
          </section>
          <section className={cx(page.panel, s.box)} aria-labelledby="alt-title">
            <h2 id="alt-title" className="a-sr-only">Alternative text</h2>
            <AltEditor id={m.id} initial={m.altText} />
          </section>
          <section className={cx(page.panel, s.box)} aria-labelledby="uses-title">
            <h2 id="uses-title" className={s.boxTitle}>Where it is used</h2>
            {uses.length === 0 ? <p className={s.small}>Not used anywhere.</p> : (
              <ul className={s.uses}>
                {uses.map((u) => (
                  <li key={`${u.href}-${u.label}`}>
                    <span className={s.small}>{u.kind}: </span><Link href={u.href}>{u.label}</Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      <DeleteImage id={m.id} used={uses.length > 0} />
    </div>
  );
}
