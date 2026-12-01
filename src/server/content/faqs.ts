import crypto from 'node:crypto';
import { ActivityAction, ContentStatus, ContentType } from '../../generated/prisma/enums.ts';
import { changeSummary, logActivity } from '../audit/activity.ts';
import type { Actor } from '../audit/activity.ts';
import type { Db, Tx } from '../db/client.ts';
import { refreshDirtyFlag } from '../publishing/engine.ts';
import { CONFLICT_MESSAGE, failure, invalid, nextOrder, prismaFailure } from './common.ts';
import type { SaveResult } from './common.ts';
import { faqDraftSchema } from './schemas.ts';

export async function listFaqs(database: Db, f: { q?: string; serviceId?: string | 'general'; status?: ContentStatus | 'ALL' } = {}) {
  return database.faq.findMany({
    where: {
      ...(f.status && f.status !== 'ALL' ? { status: f.status } : { status: { not: ContentStatus.ARCHIVED } }),
      ...(f.serviceId === 'general' ? { serviceId: null } : f.serviceId ? { serviceId: f.serviceId } : {}),
      ...(f.q ? { OR: [{ question: { contains: f.q, mode: 'insensitive' } }, { answer: { contains: f.q, mode: 'insensitive' } }] } : {}),
    },
    orderBy: [{ serviceId: { sort: 'asc', nulls: 'first' } }, { displayOrder: 'asc' }],
    include: { service: { select: { id: true, title: true } } },
  });
}

async function serviceOk(tx: Tx, serviceId: string | null) {
  return !serviceId || (await tx.service.count({ where: { id: serviceId, status: { not: ContentStatus.ARCHIVED } } })) === 1;
}

export async function createFaq(database: Db, actor: Actor, raw: unknown): Promise<SaveResult> {
  const parsed = faqDraftSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  const input = parsed.data;
  try {
    return await database.$transaction(async (tx) => {
      if (!(await serviceOk(tx, input.serviceId))) return failure('Please correct the highlighted fields.', { serviceId: 'The selected service is archived or no longer exists' });
      const displayOrder = await nextOrder(tx.faq.aggregate({ where: { serviceId: input.serviceId }, _max: { displayOrder: true } }));
      const key = `faq-${crypto.randomBytes(4).toString('hex')}`;
      const f = await tx.faq.create({ data: { ...input, key, displayOrder } });
      await logActivity(tx, actor, { action: ActivityAction.CREATE, entityType: ContentType.FAQ, entityId: f.id, entityLabel: f.question, summary: 'FAQ created as a draft' });
      return { ok: true, id: f.id, version: f.version, hasUnpublishedChanges: true };
    });
  } catch (e) {
    return prismaFailure(e, 'question');
  }
}

export async function saveFaqDraft(database: Db, actor: Actor, id: string, expectedVersion: number, raw: unknown): Promise<SaveResult> {
  const parsed = faqDraftSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  const input = parsed.data;
  try {
    return await database.$transaction(async (tx) => {
      const before = await tx.faq.findUnique({ where: { id } });
      if (!before) return failure('This FAQ no longer exists.');
      if (before.version !== expectedVersion) return { ok: false, message: CONFLICT_MESSAGE, conflict: true };
      if (!(await serviceOk(tx, input.serviceId))) return failure('Please correct the highlighted fields.', { serviceId: 'The selected service is archived or no longer exists' });
      const updated = await tx.faq.update({ where: { id, version: expectedVersion }, data: { ...input, version: { increment: 1 } } });
      const dirty = await refreshDirtyFlag(tx, 'FAQ', id);
      await logActivity(tx, actor, { action: ActivityAction.UPDATE, entityType: ContentType.FAQ, entityId: id, entityLabel: updated.question, summary: `Draft saved. ${changeSummary(before, input, { serviceId: 'service' })}` });
      return { ok: true, id, version: updated.version, hasUnpublishedChanges: dirty };
    });
  } catch (e) {
    return prismaFailure(e, 'question');
  }
}

/** Reorders the FAQs of one group (general, or one service). */
export async function reorderFaqs(database: Db, actor: Actor, orderedIds: string[]): Promise<SaveResult> {
  if (new Set(orderedIds).size !== orderedIds.length) return failure('The order contains duplicates.');
  await database.$transaction(async (tx) => {
    const groups = new Set((await tx.faq.findMany({ where: { id: { in: orderedIds } }, select: { serviceId: true } })).map((f) => f.serviceId));
    if (groups.size > 1) throw new Error('FAQs from different groups cannot be ordered together');
    for (const [i, id] of orderedIds.entries()) await tx.faq.update({ where: { id }, data: { displayOrder: i + 1 } });
    await logActivity(tx, actor, { action: ActivityAction.REORDER, entityType: ContentType.FAQ, summary: `Reordered ${orderedIds.length} FAQs (applies immediately)` });
  });
  return { ok: true, id: '', version: 0 };
}
