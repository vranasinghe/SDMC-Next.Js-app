import { ActivityAction, ContentStatus, ContentType } from '../../generated/prisma/enums.ts';
import { changeSummary, logActivity } from '../audit/activity.ts';
import type { Actor } from '../audit/activity.ts';
import type { Db } from '../db/client.ts';
import { refreshDirtyFlag } from '../publishing/engine.ts';
import { CONFLICT_MESSAGE, SLUG_LOCKED, everPublished, failure, invalid, mediaExists, nextOrder, prismaFailure } from './common.ts';
import type { SaveResult } from './common.ts';
import { consultantDraftSchema } from './schemas.ts';
import type { ConsultantDraft } from './schemas.ts';

export async function listConsultants(database: Db, f: { q?: string; status?: ContentStatus | 'ALL' } = {}) {
  return database.consultant.findMany({
    where: {
      ...(f.status && f.status !== 'ALL' ? { status: f.status } : { status: { not: ContentStatus.ARCHIVED } }),
      ...(f.q ? { OR: [{ name: { contains: f.q, mode: 'insensitive' } }, { designation: { contains: f.q, mode: 'insensitive' } }] } : {}),
    },
    orderBy: { displayOrder: 'asc' },
    select: { id: true, slug: true, name: true, designation: true, initials: true, status: true, version: true, hasUnpublishedChanges: true, updatedAt: true, portraitMedia: { select: { id: true, storageKey: true, originalFilename: true } } },
  });
}

export async function getConsultantForEdit(database: Db, id: string) {
  const consultant = await database.consultant.findUnique({ where: { id }, include: { portraitMedia: true } });
  if (!consultant) return null;
  return { consultant, slugLocked: await everPublished(database, 'CONSULTANT', id) };
}

const initialsOf = (name: string) => name.split(/\s+/).filter(Boolean).map((p) => p[0] ?? '').join('').toUpperCase().slice(0, 3);
const columns = (input: ConsultantDraft) => ({ ...input, initials: (input.initials || initialsOf(input.name)).toUpperCase(), portraitAlt: input.portraitMediaId ? input.portraitAlt : '' });

export async function createConsultant(database: Db, actor: Actor, raw: unknown): Promise<SaveResult> {
  const parsed = consultantDraftSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  try {
    return await database.$transaction(async (tx) => {
      if (!(await mediaExists(tx, [parsed.data.portraitMediaId]))) return failure('The selected portrait no longer exists.', { portraitMediaId: 'no longer exists' });
      const displayOrder = await nextOrder(tx.consultant.aggregate({ _max: { displayOrder: true } }));
      const c = await tx.consultant.create({ data: { ...columns(parsed.data), displayOrder } });
      await logActivity(tx, actor, { action: ActivityAction.CREATE, entityType: ContentType.CONSULTANT, entityId: c.id, entityLabel: c.name, summary: 'Created as a draft' });
      return { ok: true, id: c.id, version: c.version, hasUnpublishedChanges: true };
    });
  } catch (e) {
    return prismaFailure(e);
  }
}

export async function saveConsultantDraft(database: Db, actor: Actor, id: string, expectedVersion: number, raw: unknown): Promise<SaveResult> {
  const parsed = consultantDraftSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  const input = parsed.data;
  try {
    return await database.$transaction(async (tx) => {
      const before = await tx.consultant.findUnique({ where: { id } });
      if (!before) return failure('This consultant no longer exists.');
      if (before.version !== expectedVersion) return { ok: false, message: CONFLICT_MESSAGE, conflict: true };
      if (input.slug !== before.slug && (await everPublished(tx, 'CONSULTANT', id))) return failure(SLUG_LOCKED, { slug: SLUG_LOCKED });
      if (!(await mediaExists(tx, [input.portraitMediaId]))) return failure('The selected portrait no longer exists.', { portraitMediaId: 'no longer exists' });
      const updated = await tx.consultant.update({ where: { id, version: expectedVersion }, data: { ...columns(input), version: { increment: 1 } } });
      const dirty = await refreshDirtyFlag(tx, 'CONSULTANT', id);
      const summary = changeSummary(before, columns(input), { portraitMediaId: 'portrait', internalNote: 'internal note' });
      await logActivity(tx, actor, { action: ActivityAction.UPDATE, entityType: ContentType.CONSULTANT, entityId: id, entityLabel: updated.name, summary: `Draft saved. ${summary}` });
      return { ok: true, id, version: updated.version, hasUnpublishedChanges: dirty };
    });
  } catch (e) {
    return prismaFailure(e);
  }
}

export async function reorderConsultants(database: Db, actor: Actor, orderedIds: string[]): Promise<SaveResult> {
  if (new Set(orderedIds).size !== orderedIds.length) return failure('The order contains duplicates.');
  await database.$transaction(async (tx) => {
    for (const [i, id] of orderedIds.entries()) await tx.consultant.update({ where: { id }, data: { displayOrder: i + 1 } });
    await logActivity(tx, actor, { action: ActivityAction.REORDER, entityType: ContentType.CONSULTANT, summary: `Reordered ${orderedIds.length} consultants (applies immediately)` });
  });
  return { ok: true, id: '', version: 0 };
}
