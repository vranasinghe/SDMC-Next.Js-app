import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isApprovedIcon } from '@/lib/content/icons';
import { imagePreview } from '@/server/admin/preview';
import { requireAdmin } from '@/server/auth/session';
import { db } from '@/server/db/client';
import { getIndustryForEdit } from '@/server/content/industries';
import { IndustryEditor } from '../IndustryEditor';
import { industryServiceOptions } from '../options';

type Params = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  await requireAdmin();
  const { id } = await params;
  const i = await db().industry.findUnique({ where: { id }, select: { title: true } });
  return { title: i ? `${i.title} · Industries` : 'Industry not found' };
}

export default async function EditIndustryPage({ params, searchParams }: Params) {
  await requireAdmin();
  const { id } = await params;
  const sp = await searchParams;
  const found = await getIndustryForEdit(db(), id);
  if (!found) notFound();
  const { industry: i, slugLocked } = found;

  return (
    <IndustryEditor
      key={i.id}
      id={i.id}
      version={i.version}
      status={i.status}
      hasUnpublishedChanges={i.hasUnpublishedChanges}
      publishedAt={i.publishedAt?.toISOString() ?? null}
      slugLocked={slugLocked}
      services={await industryServiceOptions(db())}
      image={imagePreview(i.imageMedia, { path: i.imagePath, placeholder: i.imageIsPlaceholder })}
      draft={{
        title: i.title, slug: i.slug, summary: i.summary, description: i.description,
        icon: isApprovedIcon(i.icon) ? i.icon : 'bi-building', imageMediaId: i.imageMediaId, imageAlt: i.imageAlt,
        serviceIds: i.services.map((s) => s.serviceId), approvalStatus: i.approvalStatus === 'approved' ? 'approved' : 'draft',
      }}
      notice={sp.created ? { tone: 'success', title: 'Industry created', text: 'It is saved as a draft and is not on the website yet.' } : null}
    />
  );
}
