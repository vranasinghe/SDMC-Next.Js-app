import type { Metadata } from 'next';
import { requireAdmin } from '@/server/auth/session';
import { db } from '@/server/db/client';
import { FaqEditor } from '../FaqEditor';
import { GENERAL, faqPlacementOptions } from '../options';

export const metadata: Metadata = { title: 'New FAQ' };

export default async function NewFaqPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const placements = await faqPlacementOptions(db());
  const preset = typeof sp.service === 'string' && sp.service !== GENERAL && placements.some((p) => p.value === sp.service) ? sp.service : null;
  return (
    <FaqEditor
      id={null}
      version={1}
      status="DRAFT"
      hasUnpublishedChanges
      publishedAt={null}
      placements={placements}
      draft={{ question: '', answer: '', serviceId: preset }}
    />
  );
}
