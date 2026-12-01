import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { imagePreview } from '@/server/admin/preview';
import { requireAdmin } from '@/server/auth/session';
import { db } from '@/server/db/client';
import { getConsultantForEdit } from '@/server/content/consultants';
import { ConsultantEditor } from '../ConsultantEditor';

type Params = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

const list = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  await requireAdmin();
  const { id } = await params;
  const c = await db().consultant.findUnique({ where: { id }, select: { name: true } });
  return { title: c ? `${c.name} · Consultants` : 'Consultant not found' };
}

export default async function EditConsultantPage({ params, searchParams }: Params) {
  await requireAdmin();
  const { id } = await params;
  const sp = await searchParams;
  const found = await getConsultantForEdit(db(), id);
  if (!found) notFound();
  const { consultant: c, slugLocked } = found;

  return (
    <ConsultantEditor
      key={c.id}
      id={c.id}
      version={c.version}
      status={c.status}
      hasUnpublishedChanges={c.hasUnpublishedChanges}
      publishedAt={c.publishedAt?.toISOString() ?? null}
      slugLocked={slugLocked}
      portrait={imagePreview(c.portraitMedia, { path: c.placeholderPath, placeholder: true })}
      draft={{
        name: c.name, slug: c.slug, designation: c.designation, biography: c.biography,
        qualifications: list(c.qualifications), memberships: list(c.memberships), initials: c.initials,
        portraitMediaId: c.portraitMediaId, portraitAlt: c.portraitAlt, internalNote: c.internalNote,
      }}
      notice={sp.created ? { tone: 'success', title: 'Consultant created', text: 'The profile is saved as a draft and is not on the website yet.' } : null}
    />
  );
}
