import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { articleBodySchema } from '@/lib/content/article-body';
import { imagePreview } from '@/server/admin/preview';
import { requireAdmin } from '@/server/auth/session';
import { db } from '@/server/db/client';
import { getArticleForEdit } from '@/server/content/articles';
import { reference } from '@/server/content/schemas';
import { ArticleEditor } from '../ArticleEditor';
import { articleCategoryOptions } from '../options';

type Params = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  await requireAdmin();
  const { id } = await params;
  const a = await db().article.findUnique({ where: { id }, select: { title: true } });
  return { title: a ? `${a.title} · Knowledge Centre` : 'Article not found' };
}

export default async function EditArticlePage({ params, searchParams }: Params) {
  await requireAdmin();
  const { id } = await params;
  const sp = await searchParams;
  const [found, categories] = await Promise.all([getArticleForEdit(db(), id), articleCategoryOptions(db())]);
  if (!found) notFound();
  const { article: a, slugLocked } = found;
  // Stored JSON is re-checked so the editor never receives a malformed block.
  const body = articleBodySchema.safeParse(a.body);
  const references = reference.array().safeParse(a.references);

  return (
    <ArticleEditor
      key={a.id}
      id={a.id}
      version={a.version}
      status={a.status}
      hasUnpublishedChanges={a.hasUnpublishedChanges}
      publishedAt={a.publishedAt?.toISOString() ?? null}
      slugLocked={slugLocked}
      categories={categories}
      image={imagePreview(a.featuredImageMedia)}
      draft={{
        title: a.title, slug: a.slug, excerpt: a.excerpt, body: body.success ? body.data : [], categoryId: a.categoryId,
        featuredImageMediaId: a.featuredImageMediaId, featuredImageAlt: a.featuredImageAlt, author: a.author, reviewer: a.reviewer,
        references: references.success ? references.data : [], publishedDate: a.publishedDate, reviewedDate: a.reviewedDate,
        taxYear: a.taxYear, seoTitle: a.seoTitle, seoDescription: a.seoDescription, approved: a.approved,
      }}
      notice={!body.success || !references.success
        ? { tone: 'error', title: 'Part of this article could not be read', text: 'The stored body or references are not in the expected format, so they are shown empty. Do not save unless you intend to replace them.' }
        : sp.created ?{ tone: 'success', title: 'Article created', text: 'The article is saved as a draft and is not on the website yet.' } : null}
    />
  );
}
