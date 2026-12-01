import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { requireAdmin } from '@/server/auth/session';
import { db } from '@/server/db/client';
import { ArticleCategoryEditor } from '../ArticleCategoryEditor';

type Params = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  await requireAdmin();
  const { id } = await params;
  const c = await db().articleCategory.findUnique({ where: { id }, select: { title: true } });
  return { title: c ? `${c.title} · Article categories` : 'Category not found' };
}

export default async function EditArticleCategoryPage({ params, searchParams }: Params) {
  await requireAdmin();
  const { id } = await params;
  const sp = await searchParams;
  const c = await db().articleCategory.findUnique({ where: { id }, include: { _count: { select: { articles: true } } } });
  if (!c) notFound();
  return (
    <ArticleCategoryEditor
      key={c.id}
      id={c.id}
      input={{ title: c.title, slug: c.slug }}
      articleCount={c._count.articles}
      notice={sp.created ? { tone: 'success', title: 'Category created', text: 'You can now choose it for articles.' } : null}
    />
  );
}
