import type { Metadata } from 'next';
import { requireAdmin } from '@/server/auth/session';
import { CategoryEditor } from '../CategoryEditor';

export const metadata: Metadata = { title: 'New service category' };

export default async function NewCategoryPage() {
  await requireAdmin();
  return (
    <CategoryEditor
      id={null}
      input={{ title: '', slug: '', shortTitle: '', description: '', icon: 'bi-briefcase', imageMediaId: null, imageAlt: '' }}
      slugLocked={false}
      image={null}
      serviceCount={0}
      others={[]}
    />
  );
}
