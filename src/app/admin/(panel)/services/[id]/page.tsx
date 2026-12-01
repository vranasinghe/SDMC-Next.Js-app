import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { imagePreview } from '@/server/admin/preview';
import { requireAdmin } from '@/server/auth/session';
import { db } from '@/server/db/client';
import { getServiceForEdit, serviceDraftFromRow } from '@/server/content/services';
import { ServiceEditor } from '../ServiceEditor';
import { serviceEditorOptions } from '../options';

type Params = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  await requireAdmin();
  const { id } = await params;
  const s = await db().service.findUnique({ where: { id }, select: { title: true } });
  return { title: s ? `${s.title} · Services` : 'Service not found' };
}

export default async function EditServicePage({ params, searchParams }: Params) {
  await requireAdmin();
  const { id } = await params;
  const sp = await searchParams;
  const found = await getServiceForEdit(db(), id);
  if (!found) notFound();
  const { service: s, slugLocked } = found;
  const options = await serviceEditorOptions(db(), s.id);

  return (
    <ServiceEditor
      key={s.id}
      id={s.id}
      version={s.version}
      status={s.status}
      hasUnpublishedChanges={s.hasUnpublishedChanges}
      publishedAt={s.publishedAt?.toISOString() ?? null}
      slugLocked={slugLocked}
      categories={options.categories}
      services={options.services}
      image={imagePreview(s.imageMedia)}
      draft={serviceDraftFromRow(s, s.relatedTo.map((r) => r.relatedId))}
      notice={sp.created ? { tone: 'success', title: 'Service created', text: 'It is saved as a draft and is not on the website yet.' } : null}
    />
  );
}
