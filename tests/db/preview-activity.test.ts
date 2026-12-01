import { beforeEach, describe, expect, it } from 'vitest';
import { listActivity, parseActivityFilters } from '../../src/server/admin/activity-log.ts';
import type { Actor } from '../../src/server/audit/activity.ts';
import { saveServiceDraft, serviceDraftFromRow } from '../../src/server/content/services.ts';
import { getEnv } from '../../src/lib/env.ts';
import { buildPreview } from '../../src/server/publishing/preview.ts';
import { loadPublishedContent } from '../../src/server/publishing/public-content.ts';
import { bySlug, makeActor, resetDb, seed, testDb } from './helpers.ts';

let actor: Actor;
const draftOf = async (slug: string) => serviceDraftFromRow(await bySlug(slug), (await testDb.serviceRelation.findMany({ where: { serviceId: (await bySlug(slug)).id }, orderBy: { position: 'asc' } })).map((r) => r.relatedId));

beforeEach(async () => {
  await resetDb();
  await seed();
  actor = await makeActor();
});

describe('draft preview', () => {
  it('shows the saved draft in place of the published version without writing anything', async () => {
    const s = await bySlug('tax-advisory');
    const saved = await saveServiceDraft(testDb, actor, s.id, s.version, { ...(await draftOf('tax-advisory')), title: 'Tax advisory (preview)' });
    expect(saved.ok).toBe(true);
    const revisionsBefore = await testDb.contentRevision.count();

    const preview = await buildPreview(testDb, 'SERVICE', s.id);
    expect(preview).toMatchObject({ ok: true, noun: 'service' });
    if (!preview?.ok) return;
    const withDraft = await loadPublishedContent(testDb, getEnv(), preview.override);
    expect(withDraft.services.find((x) => x.slug === 'tax-advisory')?.title).toBe('Tax advisory (preview)');

    const live = await loadPublishedContent(testDb);
    expect(live.services.find((x) => x.slug === 'tax-advisory')?.title).not.toBe('Tax advisory (preview)');
    expect(await testDb.contentRevision.count()).toBe(revisionsBefore);
  });

  it('reports what is missing instead of previewing an incomplete draft, and ignores unknown ids', async () => {
    const s = await bySlug('tax-advisory');
    await saveServiceDraft(testDb, actor, s.id, s.version, { ...(await draftOf('tax-advisory')), summary: '' });
    const preview = await buildPreview(testDb, 'SERVICE', s.id);
    expect(preview).toMatchObject({ ok: false });
    if (preview && !preview.ok) expect(Object.keys(preview.errors)).toContain('summary');
    expect(await buildPreview(testDb, 'SERVICE', 'missing-id')).toBeNull();
  });
});

describe('Activity Log', () => {
  it('filters by action, content type and Sri Lanka calendar day, newest first', async () => {
    const at = (iso: string) => new Date(iso);
    await testDb.activityLog.createMany({ data: [
      { action: 'PUBLISH', entityType: 'SERVICE', entityLabel: 'A', summary: 'Published', actorName: 'T', createdAt: at('2026-11-30T18:31:00Z') }, // 1 Dec 00:01 SLT
      { action: 'UPDATE', entityType: 'FAQ', entityLabel: 'B', summary: 'Edited', actorName: 'T', createdAt: at('2026-11-30T18:00:00Z') }, // 30 Nov 23:30 SLT
      { action: 'PUBLISH', entityType: 'FAQ', entityLabel: 'C', summary: 'Published', actorName: 'T', createdAt: at('2026-12-02T10:00:00Z') },
    ] });

    const dec1 = await listActivity(testDb, parseActivityFilters({ from: '2026-12-01', to: '2026-12-01' }));
    expect(dec1.items.map((i) => i.entityLabel)).toEqual(['A']);

    const published = await listActivity(testDb, parseActivityFilters({ action: 'PUBLISH' }));
    expect(published.items.map((i) => i.entityLabel)).toEqual(['C', 'A']);

    const faqs = await listActivity(testDb, parseActivityFilters({ type: 'FAQ', action: 'UPDATE' }));
    expect(faqs.items.map((i) => i.entityLabel)).toEqual(['B']);
  });

  it('ignores filter values it does not recognise and swaps a reversed date range', () => {
    expect(parseActivityFilters({ action: 'DROP TABLE', type: ['FAQ', 'X'], from: '2026-13-45', page: '-3' })).toEqual({ action: undefined, type: undefined, from: undefined, to: undefined, page: 1 });
    expect(parseActivityFilters({ from: '2026-12-05', to: '2026-12-01' })).toMatchObject({ from: '2026-12-01', to: '2026-12-05' });
  });
});
