import type { Db } from '@/server/db/client';

export const GENERAL = 'general';

/** Where an FAQ can appear: the general list (homepage) or one service page. */
export async function faqPlacementOptions(database: Db) {
  const services = await database.service.findMany({
    where: { status: { not: 'ARCHIVED' } },
    orderBy: [{ displayOrder: 'asc' }, { title: 'asc' }],
    select: { id: true, title: true, slug: true, status: true },
  });
  return [
    { value: GENERAL, label: 'General (homepage)', href: '/' },
    ...services.map((s) => ({ value: s.id, label: `Service: ${s.title}${s.status === 'DRAFT' ? ' (draft)' : ''}`, href: `/services/${s.slug}` })),
  ];
}
