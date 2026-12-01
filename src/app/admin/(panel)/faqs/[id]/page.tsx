import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { requireAdmin } from '@/server/auth/session';
import { db } from '@/server/db/client';
import { FaqEditor } from '../FaqEditor';
import { faqPlacementOptions } from '../options';

type Params = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  await requireAdmin();
  const { id } = await params;
  const f = await db().faq.findUnique({ where: { id }, select: { question: true } });
  return { title: f ? `${f.question.slice(0, 60)} · FAQs` : 'FAQ not found' };
}

export default async function EditFaqPage({ params, searchParams }: Params) {
  await requireAdmin();
  const { id } = await params;
  const sp = await searchParams;
  const [faq, placements] = await Promise.all([
    db().faq.findUnique({ where: { id }, include: { service: { select: { id: true, title: true, slug: true } } } }),
    faqPlacementOptions(db()),
  ]);
  if (!faq) notFound();
  // An FAQ on an archived service keeps that placement visible, so saving does not move it silently.
  const all = faq.service && !placements.some((p) => p.value === faq.service!.id)
    ? [...placements, { value: faq.service.id, label: `Service: ${faq.service.title} (archived)`, href: `/services/${faq.service.slug}` }]
    : placements;

  return (
    <FaqEditor
      key={faq.id}
      id={faq.id}
      version={faq.version}
      status={faq.status}
      hasUnpublishedChanges={faq.hasUnpublishedChanges}
      publishedAt={faq.publishedAt?.toISOString() ?? null}
      placements={all}
      draft={{ question: faq.question, answer: faq.answer, serviceId: faq.serviceId }}
      notice={sp.created ? { tone: 'success', title: 'FAQ created', text: 'The FAQ is saved as a draft and is not on the website yet.' } : null}
    />
  );
}
