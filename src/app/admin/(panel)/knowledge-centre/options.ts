import type { Db } from '@/server/db/client';

export async function articleCategoryOptions(database: Db) {
  const categories = await database.articleCategory.findMany({ orderBy: { displayOrder: 'asc' }, select: { id: true, title: true } });
  return categories.map((c) => ({ value: c.id, label: c.title }));
}
