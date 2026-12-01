import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { requireAdmin } from '@/server/auth/session';
import { db } from '@/server/db/client';
import { ArticleEditor } from '../ArticleEditor';
import { articleCategoryOptions } from '../options';

export const metadata: Metadata = { title: 'New article' };

export default async function NewArticlePage() {
  await requireAdmin();
  const categories = await articleCategoryOptions(db());
  if (categories.length === 0) redirect('/admin/knowledge-centre/categories/new');
  return (
    <ArticleEditor
      id={null}
      version={1}
      status="DRAFT"
      hasUnpublishedChanges
      publishedAt={null}
      slugLocked={false}
      categories={categories}
      image={null}
      draft={{
        title: '', slug: '', excerpt: '', body: [], categoryId: '', featuredImageMediaId: null, featuredImageAlt: '',
        author: null, reviewer: null, references: [], publishedDate: null, reviewedDate: null, taxYear: null,
        seoTitle: null, seoDescription: null, approved: false,
      }}
    />
  );
}
