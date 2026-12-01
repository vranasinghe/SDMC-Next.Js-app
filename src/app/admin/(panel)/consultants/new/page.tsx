import type { Metadata } from 'next';
import { requireAdmin } from '@/server/auth/session';
import { ConsultantEditor } from '../ConsultantEditor';

export const metadata: Metadata = { title: 'New consultant' };

export default async function NewConsultantPage() {
  await requireAdmin();
  return (
    <ConsultantEditor
      id={null}
      version={1}
      status="DRAFT"
      hasUnpublishedChanges
      publishedAt={null}
      slugLocked={false}
      portrait={null}
      draft={{ name: '', slug: '', designation: '', biography: null, qualifications: [], memberships: [], initials: '', portraitMediaId: null, portraitAlt: '', internalNote: '' }}
    />
  );
}
