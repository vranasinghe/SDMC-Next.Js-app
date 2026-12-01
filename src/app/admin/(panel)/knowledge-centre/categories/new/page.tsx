import type { Metadata } from 'next';
import { requireAdmin } from '@/server/auth/session';
import { ArticleCategoryEditor } from '../ArticleCategoryEditor';

export const metadata: Metadata = { title: 'New article category' };

export default async function NewArticleCategoryPage() {
  await requireAdmin();
  return <ArticleCategoryEditor id={null} input={{ title: '', slug: '' }} articleCount={0} />;
}
