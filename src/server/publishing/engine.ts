import { ActivityAction, ContentStatus } from '../../generated/prisma/enums.ts';
import type { Prisma } from '../../generated/prisma/client.ts';
import { logActivity } from '../audit/activity.ts';
import type { Actor } from '../audit/activity.ts';
import type { Db, Tx } from '../db/client.ts';
import { fieldErrors } from '../content/schemas.ts';
import { adapterFor, contentTypeOf } from './adapters.ts';
import type { PublishableType } from './adapters.ts';

// Publication workflow (docs/admin/05_PUBLISHING_WORKFLOW.md). Every operation is ONE database
// transaction: validation failures return before anything is written, and a failure part-way
// rolls back, so content is never partially published. Authentication and permission checks are
// done by the caller (Server Actions → requireAdmin()) before these functions run.

export type OpResult =
  | { ok: true; version: number; revisionNumber?: number; label: string }
  | { ok: false; message: string; errors?: Record<string, string>; conflict?: boolean };

const fail = (message: string, extra: Partial<Extract<OpResult, { ok: false }>> = {}): OpResult => ({ ok: false, message, ...extra });
const CONFLICT = 'This item was changed in another window or by another action. Reload the page to see the latest version before trying again.';

async function load(tx: Tx, type: PublishableType, id: string, expectedVersion: number) {
  const adapter = adapterFor(type);
  const row = await adapter.find(tx, id);
  if (!row) return { error: fail(`This ${adapter.noun} does not exist.`) } as const;
  if (row.version !== expectedVersion) return { error: fail(CONFLICT, { conflict: true }) } as const;
  return { adapter, row } as const;
}

async function validate(tx: Tx, type: PublishableType, id: string, raw: unknown) {
  const adapter = adapterFor(type);
  const parsed = adapter.schema.safeParse(raw);
  if (!parsed.success) return { error: fail('This content is not ready to publish. Correct the highlighted fields and try again.', { errors: fieldErrors(parsed.error) }) } as const;
  const errors = await adapter.check(tx, parsed.data, id);
  const mediaIds = adapter.mediaIds(parsed.data);
  if (mediaIds.length && (await tx.mediaAsset.count({ where: { id: { in: mediaIds } } })) !== new Set(mediaIds).size) errors._media = 'A selected image no longer exists in the Media Library';
  if (Object.keys(errors).length) return { error: fail('Related records or images are not valid. Correct them and try again.', { errors }) } as const;
  return { snapshot: parsed.data, mediaIds } as const;
}

async function writeRevision(tx: Tx, actor: Actor, type: PublishableType, id: string, snapshot: unknown, mediaIds: string[], note: string) {
  const entityType = contentTypeOf(type);
  const max = await tx.contentRevision.aggregate({ where: { entityType, entityId: id }, _max: { revisionNumber: true } });
  const revisionNumber = (max._max.revisionNumber ?? 0) + 1;
  const revision = await tx.contentRevision.create({
    data: { entityType, entityId: id, revisionNumber, snapshot: snapshot as Prisma.InputJsonValue, mediaIds, note, createdById: actor.id },
  });
  return revision;
}

/**
 * Validate → immutable revision → activate, inside the caller's transaction. No activity entry
 * (the caller logs one). Used by publishEntity and by the configuration import.
 */
export async function publishInTransaction(tx: Tx, actor: Actor, type: PublishableType, id: string, note = 'Published'): Promise<OpResult> {
  const adapter = adapterFor(type);
  const v = await validate(tx, type, id, await adapter.buildSnapshot(tx, id));
  if (v.error) return v.error;
  const revision = await writeRevision(tx, actor, type, id, v.snapshot, v.mediaIds, note);
  await adapter.setState(tx, id, { status: ContentStatus.PUBLISHED, publishedRevisionId: revision.id, publishedAt: new Date(), hasUnpublishedChanges: false });
  return { ok: true, version: 0, revisionNumber: revision.revisionNumber, label: adapter.label(v.snapshot) };
}

/** Publishes the current draft as a new immutable revision and makes it the public version. */
export async function publishEntity(database: Db, actor: Actor, type: PublishableType, id: string, expectedVersion: number): Promise<OpResult> {
  return database.$transaction(async (tx) => {
    const loaded = await load(tx, type, id, expectedVersion);
    if (loaded.error) return loaded.error;
    if (loaded.row.status === ContentStatus.ARCHIVED) return fail(`Restore this ${loaded.adapter.noun} from the archive before publishing it.`);
    const r = await publishInTransaction(tx, actor, type, id);
    if (!r.ok) return r;
    await logActivity(tx, actor, { action: ActivityAction.PUBLISH, entityType: contentTypeOf(type), entityId: id, entityLabel: r.label, summary: `Published revision ${r.revisionNumber}` });
    return { ...r, version: expectedVersion + 1 };
  });
}

/** Removes the public version (the draft and all revisions are kept). */
export async function unpublishEntity(database: Db, actor: Actor, type: PublishableType, id: string, expectedVersion: number): Promise<OpResult> {
  return database.$transaction(async (tx) => {
    const loaded = await load(tx, type, id, expectedVersion);
    if (loaded.error) return loaded.error;
    if (loaded.row.status !== ContentStatus.PUBLISHED) return fail(`This ${loaded.adapter.noun} is not published.`);
    const label = await currentLabel(tx, type, id);
    await loaded.adapter.setState(tx, id, { status: ContentStatus.DRAFT, publishedRevisionId: null, hasUnpublishedChanges: true });
    await logActivity(tx, actor, { action: ActivityAction.UNPUBLISH, entityType: contentTypeOf(type), entityId: id, entityLabel: label, summary: 'Removed from the public website' });
    return { ok: true, version: expectedVersion + 1, label };
  });
}

/** Archives: removes the public version and hides the item from default lists. Reversible. */
export async function archiveEntity(database: Db, actor: Actor, type: PublishableType, id: string, expectedVersion: number): Promise<OpResult> {
  return database.$transaction(async (tx) => {
    const loaded = await load(tx, type, id, expectedVersion);
    if (loaded.error) return loaded.error;
    if (loaded.row.status === ContentStatus.ARCHIVED) return fail(`This ${loaded.adapter.noun} is already archived.`);
    const label = await currentLabel(tx, type, id);
    await loaded.adapter.setState(tx, id, { status: ContentStatus.ARCHIVED, publishedRevisionId: null, hasUnpublishedChanges: true });
    await logActivity(tx, actor, { action: ActivityAction.ARCHIVE, entityType: contentTypeOf(type), entityId: id, entityLabel: label, summary: 'Archived (removed from the public website)' });
    return { ok: true, version: expectedVersion + 1, label };
  });
}

export async function unarchiveEntity(database: Db, actor: Actor, type: PublishableType, id: string, expectedVersion: number): Promise<OpResult> {
  return database.$transaction(async (tx) => {
    const loaded = await load(tx, type, id, expectedVersion);
    if (loaded.error) return loaded.error;
    if (loaded.row.status !== ContentStatus.ARCHIVED) return fail(`This ${loaded.adapter.noun} is not archived.`);
    const label = await currentLabel(tx, type, id);
    await loaded.adapter.setState(tx, id, { status: ContentStatus.DRAFT, publishedRevisionId: null, hasUnpublishedChanges: true });
    await logActivity(tx, actor, { action: ActivityAction.UNARCHIVE, entityType: contentTypeOf(type), entityId: id, entityLabel: label, summary: 'Restored from the archive as a draft' });
    return { ok: true, version: expectedVersion + 1, label };
  });
}

/**
 * Restores an earlier revision: re-validates its snapshot against today's rules and records, writes
 * it back to the draft, and publishes it as a NEW revision (an auditable publication event).
 */
export async function restoreRevision(database: Db, actor: Actor, type: PublishableType, id: string, revisionId: string, expectedVersion: number): Promise<OpResult> {
  return database.$transaction(async (tx) => {
    const loaded = await load(tx, type, id, expectedVersion);
    if (loaded.error) return loaded.error;
    if (loaded.row.status === ContentStatus.ARCHIVED) return fail(`Restore this ${loaded.adapter.noun} from the archive first.`);
    const source = await tx.contentRevision.findFirst({ where: { id: revisionId, entityType: contentTypeOf(type), entityId: id } });
    if (!source) return fail('That revision does not belong to this item.');
    const v = await validate(tx, type, id, source.snapshot);
    if (v.error) return v.error;
    await loaded.adapter.applySnapshot(tx, id, v.snapshot);
    const revision = await writeRevision(tx, actor, type, id, v.snapshot, v.mediaIds, `Restored from revision ${source.revisionNumber}`);
    await loaded.adapter.setState(tx, id, { status: ContentStatus.PUBLISHED, publishedRevisionId: revision.id, publishedAt: new Date(), hasUnpublishedChanges: false });
    const label = loaded.adapter.label(v.snapshot);
    await logActivity(tx, actor, {
      action: ActivityAction.RESTORE_REVISION, entityType: contentTypeOf(type), entityId: id, entityLabel: label,
      summary: `Restored revision ${source.revisionNumber} and published it as revision ${revision.revisionNumber}`,
    });
    return { ok: true, version: expectedVersion + 1, revisionNumber: revision.revisionNumber, label };
  });
}

export async function listRevisions(database: Db, type: PublishableType, id: string) {
  return database.contentRevision.findMany({
    where: { entityType: contentTypeOf(type), entityId: id },
    orderBy: { revisionNumber: 'desc' },
    select: { id: true, revisionNumber: true, note: true, createdAt: true, createdBy: { select: { name: true } } },
  });
}

/**
 * Recomputes "has unpublished changes" after a draft save by comparing the draft snapshot with the
 * published snapshot (key order independent). Called inside the save transaction.
 */
export async function refreshDirtyFlag(tx: Tx, type: PublishableType, id: string): Promise<boolean> {
  const adapter = adapterFor(type);
  const row = await adapter.find(tx, id);
  if (!row) return false;
  let dirty = true;
  if (row.publishedRevisionId) {
    const published = await tx.contentRevision.findUnique({ where: { id: row.publishedRevisionId }, select: { snapshot: true } });
    const parsed = adapter.schema.safeParse(await adapter.buildSnapshot(tx, id));
    dirty = !parsed.success || stableJson(parsed.data) !== stableJson(published?.snapshot);
  }
  await setDirty(tx, type, id, dirty);
  return dirty;
}

async function setDirty(tx: Tx, type: PublishableType, id: string, hasUnpublishedChanges: boolean): Promise<void> {
  const data = { hasUnpublishedChanges };
  if (type === 'SERVICE') await tx.service.update({ where: { id }, data });
  else if (type === 'INDUSTRY') await tx.industry.update({ where: { id }, data });
  else if (type === 'CONSULTANT') await tx.consultant.update({ where: { id }, data });
  else if (type === 'ARTICLE') await tx.article.update({ where: { id }, data });
  else await tx.faq.update({ where: { id }, data });
}

async function currentLabel(tx: Tx, type: PublishableType, id: string): Promise<string> {
  if (type === 'SERVICE') return (await tx.service.findUnique({ where: { id }, select: { title: true } }))?.title ?? id;
  if (type === 'INDUSTRY') return (await tx.industry.findUnique({ where: { id }, select: { title: true } }))?.title ?? id;
  if (type === 'CONSULTANT') return (await tx.consultant.findUnique({ where: { id }, select: { name: true } }))?.name ?? id;
  if (type === 'ARTICLE') return (await tx.article.findUnique({ where: { id }, select: { title: true } }))?.title ?? id;
  return (await tx.faq.findUnique({ where: { id }, select: { question: true } }))?.question ?? id;
}

export function stableJson(value: unknown): string {
  return JSON.stringify(value, (_k, v: unknown) =>
    v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b))) : v,
  );
}
