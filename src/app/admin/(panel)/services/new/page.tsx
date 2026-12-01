import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { requireAdmin } from '@/server/auth/session';
import { db } from '@/server/db/client';
import { ServiceEditor } from '../ServiceEditor';
import { serviceEditorOptions } from '../options';

export const metadata: Metadata = { title: 'New service' };

export default async function NewServicePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const options = await serviceEditorOptions(db(), null);
  if (options.categories.length === 0) redirect('/admin/services/categories/new');
  const max = await db().service.findFirst({ orderBy: { number: 'desc' }, select: { number: true } });
  const next = String(Math.min(99, Number(max?.number ?? 0) + 1)).padStart(2, '0');
  const category = typeof sp.category === 'string' && options.categories.some((c) => c.value === sp.category) ? sp.category : options.categories[0]!.value;

  return (
    <ServiceEditor
      id={null}
      version={1}
      status="DRAFT"
      hasUnpublishedChanges
      publishedAt={null}
      slugLocked={false}
      categories={options.categories}
      services={options.services}
      image={null}
      draft={{
        title: '', slug: '', categoryId: category, number: next, summary: '', introduction: [''],
        scope: Array.from({ length: 4 }, () => ({ icon: 'bi-check2-circle' as const, title: '', text: '' })), scopeNote: null,
        audience: [''], benefits: [''], relatedServiceIds: [], icon: null, imageMediaId: null, imageAlt: '',
        seoTitle: '', seoDescription: '', approvalStatus: 'draft', approvalNote: null,
      }}
    />
  );
}
