import crypto from 'node:crypto';
import { z } from 'zod';
import { Prisma } from '../../generated/prisma/client.ts';
import { ActivityAction, ContentStatus, ContentType } from '../../generated/prisma/enums.ts';
import { logActivity } from '../audit/activity.ts';
import type { Actor } from '../audit/activity.ts';
import type { Db } from '../db/client.ts';
import { EXTENSIONS, processImage } from '../media/process.ts';
import type { StorageDriver } from '../storage/driver.ts';
import { failure } from './common.ts';
import type { SaveResult } from './common.ts';

export const PAGE_SIZE = 24;
const altSchema = z.string().trim().max(200, 'must be at most 200 characters');
const filenameSchema = z.string().trim().min(1).max(200);

/** Media Library page, newest first. */
export async function listMedia(database: Db, f: { q?: string; page?: number } = {}) {
  const where = f.q ? { OR: [{ originalFilename: { contains: f.q, mode: 'insensitive' as const } }, { altText: { contains: f.q, mode: 'insensitive' as const } }] } : {};
  const page = Math.max(1, f.page ?? 1);
  const [items, total] = await Promise.all([
    database.mediaAsset.findMany({ where, orderBy: [{ createdAt: 'desc' }, { id: 'asc' }], skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE,
      select: { id: true, originalFilename: true, mimeType: true, byteSize: true, width: true, height: true, altText: true, createdAt: true } }),
    database.mediaAsset.count({ where }),
  ]);
  return { items, total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export interface MediaUse { kind: string; label: string; href: string; via: 'draft' | 'revision' }

/** Everything that uses an image: current drafts and live records, and retained published revisions. */
export async function mediaUsage(database: Db, id: string): Promise<MediaUse[]> {
  const [categories, services, industries, consultants, articles, revisions] = await Promise.all([
    database.serviceCategory.findMany({ where: { imageMediaId: id }, select: { id: true, title: true } }),
    database.service.findMany({ where: { imageMediaId: id }, select: { id: true, title: true } }),
    database.industry.findMany({ where: { imageMediaId: id }, select: { id: true, title: true } }),
    database.consultant.findMany({ where: { portraitMediaId: id }, select: { id: true, name: true } }),
    database.article.findMany({ where: { featuredImageMediaId: id }, select: { id: true, title: true } }),
    database.contentRevision.findMany({ where: { mediaIds: { has: id } }, select: { entityType: true, entityId: true, revisionNumber: true } }),
  ]);
  const edit: Record<string, string> = { SERVICE: '/admin/services/', INDUSTRY: '/admin/industries/', CONSULTANT: '/admin/consultants/', ARTICLE: '/admin/knowledge-centre/', FAQ: '/admin/faqs/' };
  const noun: Record<string, string> = { SERVICE: 'Service', INDUSTRY: 'Industry', CONSULTANT: 'Consultant', ARTICLE: 'Article', FAQ: 'FAQ' };
  return [
    ...categories.map((c) => ({ kind: 'Service category', label: c.title, href: `/admin/services/categories/${c.id}`, via: 'draft' as const })),
    ...services.map((s) => ({ kind: 'Service', label: s.title, href: `/admin/services/${s.id}`, via: 'draft' as const })),
    ...industries.map((s) => ({ kind: 'Industry', label: s.title, href: `/admin/industries/${s.id}`, via: 'draft' as const })),
    ...consultants.map((s) => ({ kind: 'Consultant', label: s.name, href: `/admin/consultants/${s.id}`, via: 'draft' as const })),
    ...articles.map((s) => ({ kind: 'Article', label: s.title, href: `/admin/knowledge-centre/${s.id}`, via: 'draft' as const })),
    ...revisions.map((r) => ({ kind: `${noun[r.entityType] ?? r.entityType} revision`, label: `Revision ${r.revisionNumber}`, href: `${edit[r.entityType] ?? '/admin/'}${r.entityId}`, via: 'revision' as const })),
  ];
}

/**
 * Whether visitors may see an image: it belongs to a live published revision, or to a service
 * category (a live record) that has a published service. Everything else is admin-only.
 */
export async function isPublicMedia(database: Db, id: string): Promise<boolean> {
  const live = { status: ContentStatus.PUBLISHED };
  const revision = await database.contentRevision.count({
    where: { mediaIds: { has: id }, OR: [{ publishedService: live }, { publishedIndustry: live }, { publishedConsultant: live }, { publishedArticle: live }, { publishedFaq: live }] },
  });
  if (revision > 0) return true;
  return (await database.serviceCategory.count({ where: { imageMediaId: id, services: { some: live } } })) > 0;
}

export type UploadResult = SaveResult & { duplicate?: boolean };

export async function uploadMedia(database: Db, store: StorageDriver, actor: Actor, file: { bytes: Buffer; filename: string }, rawAlt: unknown): Promise<UploadResult> {
  const alt = altSchema.safeParse(rawAlt ?? '');
  if (!alt.success) return failure('Please correct the highlighted fields.', { altText: alt.error.issues[0]?.message ?? 'is not valid' });
  const name = filenameSchema.safeParse(file.filename.replace(/[\\/]/g, '_').replace(/[\u0000-\u001f]/g, ''));
  const processed = await processImage(file.bytes);
  if (!processed.ok) return failure(processed.message, { file: processed.message });

  const existing = await database.mediaAsset.findUnique({ where: { sha256: processed.sha256 }, select: { id: true } });
  if (existing) return { ok: true, id: existing.id, version: 1, duplicate: true };

  const key = `media/${crypto.randomBytes(16).toString('hex')}.${EXTENSIONS[processed.mimeType]}`;
  await store.put(key, processed.bytes, processed.mimeType);
  try {
    return await database.$transaction(async (tx) => {
      const m = await tx.mediaAsset.create({ data: {
        storageKey: key, originalFilename: name.success ? name.data : 'image', mimeType: processed.mimeType, byteSize: processed.bytes.length,
        width: processed.width, height: processed.height, altText: alt.data, sha256: processed.sha256, createdById: actor.id,
      } });
      await logActivity(tx, actor, { action: ActivityAction.UPLOAD, entityType: ContentType.MEDIA, entityId: m.id, entityLabel: m.originalFilename, summary: `Image uploaded (${m.width}×${m.height})` });
      return { ok: true as const, id: m.id, version: 1 };
    });
  } catch (e) {
    await store.delete(key).catch(() => undefined); // never leave an orphaned object
    // Lost a race with an identical upload (unique sha256; the other unique column, storageKey, is
    // random): reuse the record that won.
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
      const winner = await database.mediaAsset.findUnique({ where: { sha256: processed.sha256 }, select: { id: true } });
      if (winner) return { ok: true, id: winner.id, version: 1, duplicate: true };
    }
    throw e;
  }
}

export async function updateMediaAlt(database: Db, actor: Actor, id: string, rawAlt: unknown): Promise<SaveResult> {
  const alt = altSchema.safeParse(rawAlt);
  if (!alt.success) return failure('Please correct the highlighted fields.', { altText: alt.error.issues[0]?.message ?? 'is not valid' });
  return database.$transaction(async (tx) => {
    const before = await tx.mediaAsset.findUnique({ where: { id }, select: { altText: true, originalFilename: true } });
    if (!before) return failure('This image no longer exists.');
    await tx.mediaAsset.update({ where: { id }, data: { altText: alt.data } });
    await logActivity(tx, actor, { action: ActivityAction.UPDATE, entityType: ContentType.MEDIA, entityId: id, entityLabel: before.originalFilename, summary: 'Default alternative text updated' });
    return { ok: true, id, version: 1 };
  });
}

/** Deletes an unused image. Anything that references it (a draft or a retained revision) blocks deletion. */
export async function deleteMedia(database: Db, store: StorageDriver, actor: Actor, id: string): Promise<SaveResult> {
  const uses = await mediaUsage(database, id);
  if (uses.length > 0) return failure(`This image is used in ${uses.length} place(s), including published history. It cannot be deleted.`);
  const removed = await database.$transaction(async (tx) => {
    const m = await tx.mediaAsset.findUnique({ where: { id } });
    if (!m) return null;
    await tx.mediaAsset.delete({ where: { id } }); // foreign keys (Restrict) still guard against a race
    await logActivity(tx, actor, { action: ActivityAction.DELETE, entityType: ContentType.MEDIA, entityId: id, entityLabel: m.originalFilename, summary: 'Image deleted' });
    return m;
  }).catch(() => undefined);
  if (removed === undefined) return failure('The image is now in use and was not deleted.');
  if (removed === null) return failure('This image no longer exists.');
  await store.delete(removed.storageKey).catch(() => undefined);
  return { ok: true, id, version: 0 };
}
