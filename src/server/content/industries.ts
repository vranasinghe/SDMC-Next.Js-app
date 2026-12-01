import { ActivityAction, ContentStatus, ContentType } from '../../generated/prisma/enums.ts';
import { changeSummary, logActivity } from '../audit/activity.ts';
import type { Actor } from '../audit/activity.ts';
import type { Db, Tx } from '../db/client.ts';
import { refreshDirtyFlag } from '../publishing/engine.ts';
import { CONFLICT_MESSAGE, SLUG_LOCKED, everPublished, failure, invalid, mediaExists, nextOrder, prismaFailure } from './common.ts';
import type { SaveResult } from './common.ts';
import { industryDraftSchema } from './schemas.ts';
import type { IndustryDraft } from './schemas.ts';

export async function listIndustries(database: Db, f: { q?: string; status?: ContentStatus | 'ALL' } = {}) {
  return database.industry.findMany({
    where: {
      ...(f.status && f.status !== 'ALL' ? { status: f.status } : { status: { not: ContentStatus.ARCHIVED } }),
      ...(f.q ? { title: { contains: f.q, mode: 'insensitive' } } : {}),
    },
    orderBy: { displayOrder: 'asc' },
    select: { id: true, slug: true, title: true, icon: true, status: true, version: true, hasUnpublishedChanges: true, updatedAt: true, displayOrder: true, _count: { select: { services: true } } },
  });
}

export async function getIndustryForEdit(database: Db, id: string) {
  const industry = await database.industry.findUnique({ where: { id }, include: { services: { orderBy: { position: 'asc' }, select: { serviceId: true } }, imageMedia: true } });
  if (!industry) return null;
  return { industry, slugLocked: await everPublished(database, 'INDUSTRY', id) };
}

async function validateRefs(tx: Tx, input: IndustryDraft): Promise<Record<string, string>> {
  const errors: Record<string, string> = {};
  if (input.serviceIds.length && (await tx.service.count({ where: { id: { in: input.serviceIds }, status: { not: ContentStatus.ARCHIVED } } })) !== new Set(input.serviceIds).size) {
    errors.serviceIds = 'One of the selected services is archived or no longer exists';
  }
  if (!(await mediaExists(tx, [input.imageMediaId]))) errors.imageMediaId = 'The selected image no longer exists';
  return errors;
}

const columns = (input: IndustryDraft) => {
  const { serviceIds: _s, ...rest } = input;
  return { ...rest, imageAlt: input.imageMediaId ? input.imageAlt : '' };
};

export async function createIndustry(database: Db, actor: Actor, raw: unknown): Promise<SaveResult> {
  const parsed = industryDraftSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  const input = parsed.data;
  try {
    return await database.$transaction(async (tx) => {
      const errors = await validateRefs(tx, input);
      if (Object.keys(errors).length) return failure('Please correct the highlighted fields.', errors);
      const displayOrder = await nextOrder(tx.industry.aggregate({ _max: { displayOrder: true } }));
      const i = await tx.industry.create({ data: { ...columns(input), displayOrder } });
      if (input.serviceIds.length) await tx.industryService.createMany({ data: input.serviceIds.map((serviceId, position) => ({ industryId: i.id, serviceId, position })) });
      await logActivity(tx, actor, { action: ActivityAction.CREATE, entityType: ContentType.INDUSTRY, entityId: i.id, entityLabel: i.title, summary: 'Created as a draft' });
      return { ok: true, id: i.id, version: i.version, hasUnpublishedChanges: true };
    });
  } catch (e) {
    return prismaFailure(e);
  }
}

export async function saveIndustryDraft(database: Db, actor: Actor, id: string, expectedVersion: number, raw: unknown): Promise<SaveResult> {
  const parsed = industryDraftSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  const input = parsed.data;
  try {
    return await database.$transaction(async (tx) => {
      const before = await tx.industry.findUnique({ where: { id }, include: { services: { orderBy: { position: 'asc' } } } });
      if (!before) return failure('This industry no longer exists.');
      if (before.version !== expectedVersion) return { ok: false, message: CONFLICT_MESSAGE, conflict: true };
      if (input.slug !== before.slug && (await everPublished(tx, 'INDUSTRY', id))) return failure(SLUG_LOCKED, { slug: SLUG_LOCKED });
      const errors = await validateRefs(tx, input);
      if (Object.keys(errors).length) return failure('Please correct the highlighted fields.', errors);
      const updated = await tx.industry.update({
        where: { id, version: expectedVersion },
        data: { ...columns(input), imageIsPlaceholder: input.imageMediaId ? false : before.imageIsPlaceholder, version: { increment: 1 } },
      });
      await tx.industryService.deleteMany({ where: { industryId: id } });
      if (input.serviceIds.length) await tx.industryService.createMany({ data: input.serviceIds.map((serviceId, position) => ({ industryId: id, serviceId, position })) });
      const dirty = await refreshDirtyFlag(tx, 'INDUSTRY', id);
      const summary = changeSummary({ ...before, serviceIds: before.services.map((s) => s.serviceId) }, input, { serviceIds: 'related services', imageMediaId: 'image', summary: 'short description', description: 'detailed description' });
      await logActivity(tx, actor, { action: ActivityAction.UPDATE, entityType: ContentType.INDUSTRY, entityId: id, entityLabel: updated.title, summary: `Draft saved. ${summary}` });
      return { ok: true, id, version: updated.version, hasUnpublishedChanges: dirty };
    });
  } catch (e) {
    return prismaFailure(e);
  }
}

export async function reorderIndustries(database: Db, actor: Actor, orderedIds: string[]): Promise<SaveResult> {
  if (new Set(orderedIds).size !== orderedIds.length) return failure('The order contains duplicates.');
  await database.$transaction(async (tx) => {
    for (const [i, id] of orderedIds.entries()) await tx.industry.update({ where: { id }, data: { displayOrder: i + 1 } });
    await logActivity(tx, actor, { action: ActivityAction.REORDER, entityType: ContentType.INDUSTRY, summary: `Reordered ${orderedIds.length} industries (applies immediately)` });
  });
  return { ok: true, id: '', version: 0 };
}
