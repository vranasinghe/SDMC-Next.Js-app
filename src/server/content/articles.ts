import { ActivityAction, ContentStatus, ContentType } from '../../generated/prisma/enums.ts';
import type { Prisma } from '../../generated/prisma/client.ts';
import { changeSummary, logActivity } from '../audit/activity.ts';
import type { Actor } from '../audit/activity.ts';
import type { Db } from '../db/client.ts';
import { refreshDirtyFlag } from '../publishing/engine.ts';
import { CONFLICT_MESSAGE, SLUG_LOCKED, everPublished, failure, invalid, mediaExists, nextOrder, prismaFailure } from './common.ts';
import type { SaveResult } from './common.ts';
import { articleCategoryInputSchema, articleDraftSchema } from './schemas.ts';
import type { ArticleDraft } from './schemas.ts';

export async function listArticles(database: Db, f: { q?: string; categoryId?: string; status?: ContentStatus | 'ALL' } = {}) {
  return database.article.findMany({
    where: {
      ...(f.status && f.status !== 'ALL' ? { status: f.status } : { status: { not: ContentStatus.ARCHIVED } }),
      ...(f.categoryId ? { categoryId: f.categoryId } : {}),
      ...(f.q ? { OR: [{ title: { contains: f.q, mode: 'insensitive' } }, { excerpt: { contains: f.q, mode: 'insensitive' } }] } : {}),
    },
    orderBy: [{ updatedAt: 'desc' }],
    select: { id: true, slug: true, title: true, status: true, version: true, hasUnpublishedChanges: true, approved: true, publishedDate: true, updatedAt: true, category: { select: { id: true, title: true } } },
  });
}

export async function getArticleForEdit(database: Db, id: string) {
  const article = await database.article.findUnique({ where: { id }, include: { featuredImageMedia: true } });
  if (!article) return null;
  return { article, slugLocked: await everPublished(database, 'ARTICLE', id) };
}

const columns = (input: ArticleDraft) => ({
  ...input,
  body: input.body as Prisma.InputJsonValue,
  references: input.references as Prisma.InputJsonValue,
  featuredImageAlt: input.featuredImageMediaId ? input.featuredImageAlt : '',
});

export async function createArticle(database: Db, actor: Actor, raw: unknown): Promise<SaveResult> {
  const parsed = articleDraftSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  const input = parsed.data;
  try {
    return await database.$transaction(async (tx) => {
      if (!(await tx.articleCategory.count({ where: { id: input.categoryId } }))) return failure('Please correct the highlighted fields.', { categoryId: 'Choose a category' });
      if (!(await mediaExists(tx, [input.featuredImageMediaId]))) return failure('The selected image no longer exists.', { featuredImageMediaId: 'no longer exists' });
      const a = await tx.article.create({ data: { ...columns(input), approvedAt: input.approved ? new Date() : null } });
      await logActivity(tx, actor, { action: ActivityAction.CREATE, entityType: ContentType.ARTICLE, entityId: a.id, entityLabel: a.title, summary: 'Article saved as a draft' });
      return { ok: true, id: a.id, version: a.version, hasUnpublishedChanges: true };
    });
  } catch (e) {
    return prismaFailure(e);
  }
}

export async function saveArticleDraft(database: Db, actor: Actor, id: string, expectedVersion: number, raw: unknown): Promise<SaveResult> {
  const parsed = articleDraftSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  const input = parsed.data;
  try {
    return await database.$transaction(async (tx) => {
      const before = await tx.article.findUnique({ where: { id } });
      if (!before) return failure('This article no longer exists.');
      if (before.version !== expectedVersion) return { ok: false, message: CONFLICT_MESSAGE, conflict: true };
      if (input.slug !== before.slug && (await everPublished(tx, 'ARTICLE', id))) return failure(SLUG_LOCKED, { slug: SLUG_LOCKED });
      if (!(await tx.articleCategory.count({ where: { id: input.categoryId } }))) return failure('Please correct the highlighted fields.', { categoryId: 'Choose a category' });
      if (!(await mediaExists(tx, [input.featuredImageMediaId]))) return failure('The selected image no longer exists.', { featuredImageMediaId: 'no longer exists' });
      const approvedAt = input.approved ? (before.approved ? before.approvedAt : new Date()) : null;
      const updated = await tx.article.update({ where: { id, version: expectedVersion }, data: { ...columns(input), approvedAt, version: { increment: 1 } } });
      const dirty = await refreshDirtyFlag(tx, 'ARTICLE', id);
      const summary = changeSummary(before, input, { featuredImageMediaId: 'featured image', publishedDate: 'published date', reviewedDate: 'reviewed date', approved: 'professional approval' });
      await logActivity(tx, actor, { action: ActivityAction.UPDATE, entityType: ContentType.ARTICLE, entityId: id, entityLabel: updated.title, summary: `Article saved as draft. ${summary}` });
      return { ok: true, id, version: updated.version, hasUnpublishedChanges: dirty };
    });
  } catch (e) {
    return prismaFailure(e);
  }
}

// ------------------------------------------------------------------ article categories (live)

export async function listArticleCategories(database: Db) {
  return database.articleCategory.findMany({ orderBy: { displayOrder: 'asc' }, include: { _count: { select: { articles: { where: { status: { not: ContentStatus.ARCHIVED } } } } } } });
}

export async function saveArticleCategory(database: Db, actor: Actor, id: string | null, raw: unknown): Promise<SaveResult> {
  const parsed = articleCategoryInputSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  try {
    return await database.$transaction(async (tx) => {
      if (id) {
        const before = await tx.articleCategory.findUnique({ where: { id } });
        if (!before) return failure('This category no longer exists.');
        const c = await tx.articleCategory.update({ where: { id }, data: parsed.data });
        await logActivity(tx, actor, { action: ActivityAction.UPDATE, entityType: ContentType.ARTICLE_CATEGORY, entityId: id, entityLabel: c.title, summary: `Article category updated (live). ${changeSummary(before, parsed.data)}` });
        return { ok: true, id, version: 1 };
      }
      const displayOrder = await nextOrder(tx.articleCategory.aggregate({ _max: { displayOrder: true } }));
      const c = await tx.articleCategory.create({ data: { ...parsed.data, displayOrder } });
      await logActivity(tx, actor, { action: ActivityAction.CREATE, entityType: ContentType.ARTICLE_CATEGORY, entityId: c.id, entityLabel: c.title, summary: 'Article category created' });
      return { ok: true, id: c.id, version: 1 };
    });
  } catch (e) {
    return prismaFailure(e, 'title');
  }
}

export async function deleteArticleCategory(database: Db, actor: Actor, id: string): Promise<SaveResult> {
  return database.$transaction(async (tx) => {
    const c = await tx.articleCategory.findUnique({ where: { id }, include: { _count: { select: { articles: true } } } });
    if (!c) return failure('This category no longer exists.');
    if (c._count.articles > 0) return failure(`${c._count.articles} article(s) (including archived ones) use this category. Move them to another category first.`);
    await tx.articleCategory.delete({ where: { id } });
    await logActivity(tx, actor, { action: ActivityAction.DELETE, entityType: ContentType.ARTICLE_CATEGORY, entityId: id, entityLabel: c.title, summary: 'Article category deleted' });
    return { ok: true, id, version: 0 };
  });
}

export async function reorderArticleCategories(database: Db, actor: Actor, orderedIds: string[]): Promise<SaveResult> {
  if (new Set(orderedIds).size !== orderedIds.length) return failure('The order contains duplicates.');
  await database.$transaction(async (tx) => {
    for (const [i, id] of orderedIds.entries()) await tx.articleCategory.update({ where: { id }, data: { displayOrder: i + 1 } });
    await logActivity(tx, actor, { action: ActivityAction.REORDER, entityType: ContentType.ARTICLE_CATEGORY, summary: `Reordered ${orderedIds.length} article categories` });
  });
  return { ok: true, id: '', version: 0 };
}
