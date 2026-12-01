import type { Metadata } from 'next';
import { requireAdmin } from '@/server/auth/session';
import { db } from '@/server/db/client';
import { IndustryEditor } from '../IndustryEditor';
import { industryServiceOptions } from '../options';

export const metadata: Metadata = { title: 'New industry' };

export default async function NewIndustryPage() {
  await requireAdmin();
  return (
    <IndustryEditor
      id={null}
      version={1}
      status="DRAFT"
      hasUnpublishedChanges
      publishedAt={null}
      slugLocked={false}
      services={await industryServiceOptions(db())}
      image={null}
      draft={{ title: '', slug: '', summary: '', description: '', icon: 'bi-building', imageMediaId: null, imageAlt: '', serviceIds: [], approvalStatus: 'draft' }}
    />
  );
}
