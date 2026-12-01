import type { Db } from '@/server/db/client';

// Choices for the service editor: categories, and the services it can link to.

export async function serviceEditorOptions(database: Db, selfId: string | null) {
  const [categories, services] = await Promise.all([
    database.serviceCategory.findMany({ orderBy: { displayOrder: 'asc' }, select: { id: true, title: true } }),
    database.service.findMany({
      where: { status: { not: 'ARCHIVED' }, ...(selfId ? { id: { not: selfId } } : {}) },
      orderBy: [{ displayOrder: 'asc' }, { title: 'asc' }],
      select: { id: true, title: true, status: true, category: { select: { title: true } } },
    }),
  ]);
  return {
    categories: categories.map((c) => ({ value: c.id, label: c.title })),
    services: services.map((s) => ({ value: s.id, label: s.title, hint: `${s.category.title}${s.status === 'DRAFT' ? ' · draft (hidden until published)' : ''}` })),
  };
}
