import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isApprovedIcon } from '@/lib/content/icons';
import { imagePreview } from '@/server/admin/preview';
import { requireAdmin } from '@/server/auth/session';
import { db } from '@/server/db/client';
import { CategoryEditor } from '../CategoryEditor';

type Params = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  await requireAdmin();
  const { id } = await params;
  const c = await db().serviceCategory.findUnique({ where: { id }, select: { title: true } });
  return { title: c ? `${c.title} · Service categories` : 'Category not found' };
}

export default async function EditCategoryPage({ params, searchParams }: Params) {
  await requireAdmin();
  const { id } = await params;
  const sp = await searchParams;
  const c = await db().serviceCategory.findUnique({ where: { id }, include: { imageMedia: true } });
  if (!c) notFound();
  const [serviceCount, published, others] = await Promise.all([
    db().service.count({ where: { categoryId: id } }),
    db().service.count({ where: { categoryId: id, status: 'PUBLISHED' } }),
    db().serviceCategory.findMany({ where: { id: { not: id } }, orderBy: { displayOrder: 'asc' }, select: { id: true, title: true } }),
  ]);

  return (
    <CategoryEditor
      key={c.id}
      id={c.id}
      input={{
        title: c.title, slug: c.slug, shortTitle: c.shortTitle, description: c.description,
        icon: isApprovedIcon(c.icon) ? c.icon : 'bi-briefcase', imageMediaId: c.imageMediaId, imageAlt: c.imageAlt,
      }}
      slugLocked={published > 0}
      image={imagePreview(c.imageMedia, { path: c.imagePath, placeholder: c.imageIsPlaceholder })}
      serviceCount={serviceCount}
      others={others.map((o) => ({ value: o.id, label: o.title }))}
      notice={sp.created ? { tone: 'success', title: 'Category created', text: 'It appears on the website once one of its services is published.' } : null}
    />
  );
}
