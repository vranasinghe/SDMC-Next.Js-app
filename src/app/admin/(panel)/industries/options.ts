import type { Db } from '@/server/db/client';

/** Services an industry can link to (archived ones are excluded). */
export async function industryServiceOptions(database: Db) {
  const services = await database.service.findMany({
    where: { status: { not: 'ARCHIVED' } },
    orderBy: [{ displayOrder: 'asc' }, { title: 'asc' }],
    select: { id: true, title: true, status: true, category: { select: { title: true } } },
  });
  return services.map((s) => ({ value: s.id, label: s.title, hint: `${s.category.title}${s.status === 'DRAFT' ? ' · draft (hidden until published)' : ''}` }));
}
