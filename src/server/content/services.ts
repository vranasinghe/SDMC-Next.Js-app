import { ActivityAction, ContentStatus, ContentType } from '../../generated/prisma/enums.ts';
import { changeSummary, logActivity } from '../audit/activity.ts';
import type { Actor } from '../audit/activity.ts';
import type { Db, Tx } from '../db/client.ts';
import { refreshDirtyFlag } from '../publishing/engine.ts';
import { CONFLICT_MESSAGE, SLUG_LOCKED, everPublished, failure, invalid, mediaExists, nextOrder, prismaFailure } from './common.ts';
import type { SaveResult } from './common.ts';
import { categoryInputSchema, serviceDraftSchema } from './schemas.ts';
import type { ServiceDraft } from './schemas.ts';

// Services and service categories: admin reads and draft writes. Publication is in
// ../publishing/engine.ts. Callers (Server Actions) authenticate before calling these.

const LABELS = { introduction: 'introduction', relatedServiceIds: 'related services', imageMediaId: 'image', seoTitle: 'SEO title', seoDescription: 'meta description', approvalStatus: 'approval status' };

export interface ServiceListFilters {
  q?: string;
  categoryId?: string;
  status?: ContentStatus | 'ALL';
}

export async function listServices(database: Db, f: ServiceListFilters = {}) {
  return database.service.findMany({
    where: {
      ...(f.status && f.status !== 'ALL' ? { status: f.status } : { status: { not: ContentStatus.ARCHIVED } }),
      ...(f.categoryId ? { categoryId: f.categoryId } : {}),
      ...(f.q ? { OR: [{ title: { contains: f.q, mode: 'insensitive' } }, { slug: { contains: f.q, mode: 'insensitive' } }] } : {}),
    },
    orderBy: [{ displayOrder: 'asc' }, { title: 'asc' }],
    select: { id: true, slug: true, title: true, number: true, status: true, version: true, hasUnpublishedChanges: true, updatedAt: true, approvalStatus: true, category: { select: { id: true, title: true } } },
  });
}

export async function getServiceForEdit(database: Db, id: string) {
  const s = await database.service.findUnique({
    where: { id },
    include: { relatedTo: { orderBy: { position: 'asc' }, select: { relatedId: true } }, imageMedia: true, category: { select: { title: true } } },
  });
  if (!s) return null;
  const published = await everPublished(database, 'SERVICE', id);
  return { service: s, slugLocked: published };
}

async function validateRefs(tx: Tx, input: ServiceDraft, selfId?: string): Promise<Record<string, string>> {
  const errors: Record<string, string> = {};
  if (!(await tx.serviceCategory.count({ where: { id: input.categoryId } }))) errors.categoryId = 'Choose a category';
  if (selfId && input.relatedServiceIds.includes(selfId)) errors.relatedServiceIds = 'A service cannot be related to itself';
  else if (input.relatedServiceIds.length && (await tx.service.count({ where: { id: { in: input.relatedServiceIds }, status: { not: ContentStatus.ARCHIVED } } })) !== new Set(input.relatedServiceIds).size) {
    errors.relatedServiceIds = 'One of the related services is archived or no longer exists';
  }
  if (!(await mediaExists(tx, [input.imageMediaId]))) errors.imageMediaId = 'The selected image no longer exists';
  return errors;
}

function columns(input: ServiceDraft) {
  const { relatedServiceIds: _r, ...rest } = input;
  return { ...rest, imageAlt: input.imageMediaId ? input.imageAlt : '' };
}

export async function createService(database: Db, actor: Actor, raw: unknown): Promise<SaveResult> {
  const parsed = serviceDraftSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  const input = parsed.data;
  try {
    return await database.$transaction(async (tx) => {
      const errors = await validateRefs(tx, input);
      if (Object.keys(errors).length) return failure('Please correct the highlighted fields.', errors);
      const displayOrder = await nextOrder(tx.service.aggregate({ _max: { displayOrder: true } }));
      const s = await tx.service.create({ data: { ...columns(input), displayOrder, status: ContentStatus.DRAFT } });
      if (input.relatedServiceIds.length) await tx.serviceRelation.createMany({ data: input.relatedServiceIds.map((relatedId, position) => ({ serviceId: s.id, relatedId, position })) });
      await logActivity(tx, actor, { action: ActivityAction.CREATE, entityType: ContentType.SERVICE, entityId: s.id, entityLabel: s.title, summary: 'Created as a draft' });
      return { ok: true, id: s.id, version: s.version, hasUnpublishedChanges: true };
    });
  } catch (e) {
    return prismaFailure(e);
  }
}

export async function saveServiceDraft(database: Db, actor: Actor, id: string, expectedVersion: number, raw: unknown): Promise<SaveResult> {
  const parsed = serviceDraftSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  const input = parsed.data;
  try {
    return await database.$transaction(async (tx) => {
      const before = await tx.service.findUnique({ where: { id }, include: { relatedTo: { orderBy: { position: 'asc' } } } });
      if (!before) return failure('This service no longer exists.');
      if (before.version !== expectedVersion) return { ok: false, message: CONFLICT_MESSAGE, conflict: true };
      if (input.slug !== before.slug && (await everPublished(tx, 'SERVICE', id))) return failure(SLUG_LOCKED, { slug: SLUG_LOCKED });
      const errors = await validateRefs(tx, input, id);
      if (Object.keys(errors).length) return failure('Please correct the highlighted fields.', errors);
      const updated = await tx.service.update({ where: { id, version: expectedVersion }, data: { ...columns(input), version: { increment: 1 } } });
      await tx.serviceRelation.deleteMany({ where: { serviceId: id } });
      if (input.relatedServiceIds.length) await tx.serviceRelation.createMany({ data: input.relatedServiceIds.map((relatedId, position) => ({ serviceId: id, relatedId, position })) });
      const dirty = await refreshDirtyFlag(tx, 'SERVICE', id);
      const summary = changeSummary({ ...columns(serviceDraftFromRow(before)), relatedServiceIds: before.relatedTo.map((r) => r.relatedId) }, { ...columns(input), relatedServiceIds: input.relatedServiceIds }, LABELS);
      await logActivity(tx, actor, { action: ActivityAction.UPDATE, entityType: ContentType.SERVICE, entityId: id, entityLabel: updated.title, summary: `Draft saved. ${summary}` });
      return { ok: true, id, version: updated.version, hasUnpublishedChanges: dirty };
    });
  } catch (e) {
    return prismaFailure(e);
  }
}

/** Editor state from a row (also used for change summaries). */
export function serviceDraftFromRow(s: { title: string; slug: string; categoryId: string; number: string; summary: string; introduction: unknown; scope: unknown; scopeNote: string | null; audience: unknown; benefits: unknown; icon: string | null; imageMediaId: string | null; imageAlt: string; seoTitle: string; seoDescription: string; approvalStatus: string; approvalNote: string | null }, relatedServiceIds: string[] = []): ServiceDraft {
  return {
    title: s.title, slug: s.slug, categoryId: s.categoryId, number: s.number, summary: s.summary,
    introduction: arr(s.introduction), scope: Array.isArray(s.scope) ? (s.scope as ServiceDraft['scope']) : [], scopeNote: s.scopeNote,
    audience: arr(s.audience), benefits: arr(s.benefits), relatedServiceIds, icon: s.icon as ServiceDraft['icon'], imageMediaId: s.imageMediaId, imageAlt: s.imageAlt,
    seoTitle: s.seoTitle, seoDescription: s.seoDescription, approvalStatus: s.approvalStatus === 'approved' ? 'approved' : 'draft', approvalNote: s.approvalNote,
  };
}

const arr = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

export async function reorderServices(database: Db, actor: Actor, orderedIds: string[]): Promise<SaveResult> {
  return reorder(database, actor, orderedIds, 'SERVICE');
}

async function reorder(database: Db, actor: Actor, orderedIds: string[], type: 'SERVICE'): Promise<SaveResult> {
  if (new Set(orderedIds).size !== orderedIds.length) return failure('The order contains duplicates.');
  await database.$transaction(async (tx) => {
    for (const [i, id] of orderedIds.entries()) await tx.service.update({ where: { id }, data: { displayOrder: i + 1 } });
    await logActivity(tx, actor, { action: ActivityAction.REORDER, entityType: ContentType[type], summary: `Reordered ${orderedIds.length} services` });
  });
  return { ok: true, id: '', version: 0 };
}

// ------------------------------------------------------------------ categories (live records)

export async function listCategories(database: Db) {
  return database.serviceCategory.findMany({
    orderBy: { displayOrder: 'asc' },
    include: { imageMedia: true, _count: { select: { services: { where: { status: { not: ContentStatus.ARCHIVED } } } } } },
  });
}

export async function saveCategory(database: Db, actor: Actor, id: string | null, raw: unknown): Promise<SaveResult> {
  const parsed = categoryInputSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  const input = { ...parsed.data, imageAlt: parsed.data.imageMediaId ? parsed.data.imageAlt : '' };
  if (input.imageMediaId && !input.imageAlt) return failure('Please correct the highlighted fields.', { imageAlt: 'Alternative text is required when an image is selected' });
  try {
    return await database.$transaction(async (tx) => {
      if (!(await mediaExists(tx, [input.imageMediaId]))) return failure('The selected image no longer exists.', { imageMediaId: 'no longer exists' });
      if (id) {
        const before = await tx.serviceCategory.findUnique({ where: { id } });
        if (!before) return failure('This category no longer exists.');
        // The category slug is the public anchor (/services#tax) of published pages: locked once used.
        if (before.slug !== input.slug && (await tx.service.count({ where: { categoryId: id, status: ContentStatus.PUBLISHED } }))) {
          return failure('The category address cannot change while it has published services.', { slug: 'locked while the category has published services' });
        }
        const c = await tx.serviceCategory.update({ where: { id }, data: { ...input, imageIsPlaceholder: input.imageMediaId ? false : before.imageIsPlaceholder } });
        await logActivity(tx, actor, { action: ActivityAction.UPDATE, entityType: ContentType.SERVICE_CATEGORY, entityId: id, entityLabel: c.title, summary: `Category updated (live). ${changeSummary(before, input)}` });
        return { ok: true, id, version: 1 };
      }
      const displayOrder = await nextOrder(tx.serviceCategory.aggregate({ _max: { displayOrder: true } }));
      const c = await tx.serviceCategory.create({ data: { ...input, displayOrder } });
      await logActivity(tx, actor, { action: ActivityAction.CREATE, entityType: ContentType.SERVICE_CATEGORY, entityId: c.id, entityLabel: c.title, summary: 'Category created (shown publicly once it has a published service)' });
      return { ok: true, id: c.id, version: 1 };
    });
  } catch (e) {
    return prismaFailure(e);
  }
}

export async function reorderCategories(database: Db, actor: Actor, orderedIds: string[]): Promise<SaveResult> {
  if (new Set(orderedIds).size !== orderedIds.length) return failure('The order contains duplicates.');
  await database.$transaction(async (tx) => {
    for (const [i, id] of orderedIds.entries()) await tx.serviceCategory.update({ where: { id }, data: { displayOrder: i + 1 } });
    await logActivity(tx, actor, { action: ActivityAction.REORDER, entityType: ContentType.SERVICE_CATEGORY, summary: `Reordered ${orderedIds.length} service categories` });
  });
  return { ok: true, id: '', version: 0 };
}

/**
 * Deletes a category. If services still use it, they must be moved to `reassignToId` first:
 * every draft moves, and every PUBLISHED service gets a new revision that differs from its current
 * public version only in the category (other unpublished draft edits are NOT published).
 */
export async function deleteCategory(database: Db, actor: Actor, id: string, reassignToId: string | null): Promise<SaveResult> {
  return database.$transaction(async (tx) => {
    const cat = await tx.serviceCategory.findUnique({ where: { id }, include: { services: { select: { id: true, title: true, status: true, publishedRevisionId: true } } } });
    if (!cat) return failure('This category no longer exists.');
    const active = cat.services.filter((s) => s.status !== ContentStatus.ARCHIVED);
    if (cat.services.length && !reassignToId) {
      return failure(active.length
        ? `${active.length} service(s) still use this category. Choose a category to move them to.`
        : 'Archived services still reference this category. Choose a category to move them to.', { reassignToId: 'required' });
    }
    if (reassignToId) {
      if (reassignToId === id) return failure('Choose a different category.', { reassignToId: 'must be a different category' });
      const target = await tx.serviceCategory.findUnique({ where: { id: reassignToId } });
      if (!target) return failure('The target category no longer exists.', { reassignToId: 'no longer exists' });
      for (const s of cat.services) {
        await tx.service.update({ where: { id: s.id }, data: { categoryId: target.id, version: { increment: 1 } } });
        if (s.publishedRevisionId) {
          const current = await tx.contentRevision.findUniqueOrThrow({ where: { id: s.publishedRevisionId } });
          const snapshot = { ...(current.snapshot as Record<string, unknown>), categoryId: target.id };
          const max = await tx.contentRevision.aggregate({ where: { entityType: 'SERVICE', entityId: s.id }, _max: { revisionNumber: true } });
          const rev = await tx.contentRevision.create({
            data: { entityType: 'SERVICE', entityId: s.id, revisionNumber: (max._max.revisionNumber ?? 0) + 1, snapshot, mediaIds: current.mediaIds, note: `Category changed from “${cat.title}” to “${target.title}”`, createdById: actor.id },
          });
          await tx.service.update({ where: { id: s.id }, data: { publishedRevisionId: rev.id, publishedAt: new Date() } });
        }
        await refreshDirtyFlag(tx, 'SERVICE', s.id);
      }
      await logActivity(tx, actor, { action: ActivityAction.REASSIGN, entityType: ContentType.SERVICE_CATEGORY, entityId: id, entityLabel: cat.title, summary: `Moved ${cat.services.length} service(s) to “${target.title}”` });
    }
    await tx.serviceCategory.delete({ where: { id } });
    await logActivity(tx, actor, { action: ActivityAction.DELETE, entityType: ContentType.SERVICE_CATEGORY, entityId: id, entityLabel: cat.title, summary: 'Category deleted' });
    return { ok: true, id, version: 0 };
  });
}
