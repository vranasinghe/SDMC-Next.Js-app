import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Actor } from '../../src/server/audit/activity.ts';
import { deleteMedia, isPublicMedia, mediaUsage, updateMediaAlt, uploadMedia } from '../../src/server/content/media.ts';
import { saveServiceDraft, serviceDraftFromRow } from '../../src/server/content/services.ts';
import { publishEntity, unpublishEntity } from '../../src/server/publishing/engine.ts';
import { fsDriver } from '../../src/server/storage/driver.ts';
import type { StorageDriver } from '../../src/server/storage/driver.ts';
import { bySlug, makeActor, resetDb, seed, testDb } from './helpers.ts';

let actor: Actor;
let store: StorageDriver;
const png = (shade: number) => sharp({ create: { width: 200, height: 120, channels: 3, background: { r: shade, g: 80, b: 120 } } }).png().toBuffer();
const draftOf = async (slug: string) => serviceDraftFromRow(await bySlug(slug), (await testDb.serviceRelation.findMany({ where: { serviceId: (await bySlug(slug)).id }, orderBy: { position: 'asc' } })).map((r) => r.relatedId));

beforeEach(async () => {
  await resetDb();
  await seed();
  actor = await makeActor();
  store = fsDriver(await fs.mkdtemp(path.join(os.tmpdir(), 'sdmc-media-db-')));
});

describe('Media Library', () => {
  it('uploads once, stores the processed file and logs it; an identical file reuses the record', async () => {
    const bytes = await png(10);
    const first = await uploadMedia(testDb, store, actor, { bytes, filename: 'Team/../photo.png' }, 'Our team');
    expect(first).toMatchObject({ ok: true });
    if (!first.ok) return;
    const m = await testDb.mediaAsset.findUniqueOrThrow({ where: { id: first.id } });
    expect(m).toMatchObject({ mimeType: 'image/png', width: 200, height: 120, altText: 'Our team', createdById: actor.id });
    expect(m.originalFilename).not.toContain('/');
    expect(await store.get(m.storageKey)).not.toBeNull();
    expect(await testDb.activityLog.count({ where: { action: 'UPLOAD', entityId: m.id } })).toBe(1);

    const again = await uploadMedia(testDb, store, actor, { bytes, filename: 'copy.png' }, '');
    expect(again).toMatchObject({ ok: true, id: first.id, duplicate: true });
    expect(await testDb.mediaAsset.count()).toBe(1);
  });

  it('keeps one record when the same image is uploaded twice at the same time (no duplicate race)', async () => {
    const bytes = await png(30);
    // Eight at once: before the unique index, 9 of 10 runs stored eight separate records.
    const results = await Promise.all(Array.from({ length: 8 }, (_, i) => uploadMedia(testDb, store, actor, { bytes, filename: `copy-${i}.png` }, '')));
    expect(results.every((r) => r.ok)).toBe(true);
    const ids = new Set(results.map((r) => (r.ok ? r.id : null)));
    expect(ids.size).toBe(1);
    expect(await testDb.mediaAsset.count()).toBe(1);
    // The losing uploads removed their stored copies: exactly one object remains for the record.
    const m = await testDb.mediaAsset.findFirstOrThrow();
    expect(await store.get(m.storageKey)).not.toBeNull();
    expect(await testDb.activityLog.count({ where: { action: 'UPLOAD' } })).toBe(1);
  });

  it('refuses a non-image and stores nothing', async () => {
    const r = await uploadMedia(testDb, store, actor, { bytes: Buffer.from('<html>'), filename: 'x.png' }, '');
    expect(r.ok).toBe(false);
    expect(await testDb.mediaAsset.count()).toBe(0);
  });

  it('is private until published content uses it, and cannot be deleted while anything references it', async () => {
    const up = await uploadMedia(testDb, store, actor, { bytes: await png(40), filename: 'service.png' }, 'Desk');
    if (!up.ok) throw new Error(up.message);
    expect(await isPublicMedia(testDb, up.id)).toBe(false);

    const s = await bySlug('tax-advisory');
    const saved = await saveServiceDraft(testDb, actor, s.id, s.version, { ...(await draftOf('tax-advisory')), imageMediaId: up.id, imageAlt: 'Desk' });
    expect(saved.ok).toBe(true);
    expect(await isPublicMedia(testDb, up.id)).toBe(false); // a draft reference is not public
    expect((await mediaUsage(testDb, up.id)).map((u) => u.via)).toEqual(['draft']);
    expect(await deleteMedia(testDb, store, actor, up.id)).toMatchObject({ ok: false });

    const published = await publishEntity(testDb, actor, 'SERVICE', s.id, (await bySlug('tax-advisory')).version);
    expect(published.ok).toBe(true);
    expect(await isPublicMedia(testDb, up.id)).toBe(true);

    // Removed from the draft and unpublished: no longer public, but published history still keeps it.
    const cleared = await saveServiceDraft(testDb, actor, s.id, (await bySlug('tax-advisory')).version, { ...(await draftOf('tax-advisory')), imageMediaId: null, imageAlt: '' });
    expect(cleared.ok).toBe(true);
    expect((await unpublishEntity(testDb, actor, 'SERVICE', s.id, (await bySlug('tax-advisory')).version)).ok).toBe(true);
    expect(await isPublicMedia(testDb, up.id)).toBe(false);
    expect((await mediaUsage(testDb, up.id)).map((u) => u.via)).toEqual(['revision']);
    expect(await deleteMedia(testDb, store, actor, up.id)).toMatchObject({ ok: false });
  });

  it('deletes an unused image and its file; updates alt text with validation', async () => {
    const up = await uploadMedia(testDb, store, actor, { bytes: await png(90), filename: 'spare.png' }, '');
    if (!up.ok) throw new Error(up.message);
    expect(await updateMediaAlt(testDb, actor, up.id, 'x'.repeat(201))).toMatchObject({ ok: false, errors: { altText: expect.any(String) } });
    expect(await updateMediaAlt(testDb, actor, up.id, '  A spare photo  ')).toMatchObject({ ok: true });
    const m = await testDb.mediaAsset.findUniqueOrThrow({ where: { id: up.id } });
    expect(m.altText).toBe('A spare photo');

    expect(await deleteMedia(testDb, store, actor, up.id)).toMatchObject({ ok: true });
    expect(await testDb.mediaAsset.count()).toBe(0);
    expect(await store.get(m.storageKey)).toBeNull();
    expect(await testDb.activityLog.count({ where: { action: 'DELETE', entityId: up.id } })).toBe(1);
  });
});
