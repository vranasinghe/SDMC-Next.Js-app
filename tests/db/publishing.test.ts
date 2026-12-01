import { beforeEach, describe, expect, it } from 'vitest';
import type { Actor } from '../../src/server/audit/activity.ts';
import { createArticle, saveArticleDraft } from '../../src/server/content/articles.ts';
import { deleteCategory, saveServiceDraft, serviceDraftFromRow } from '../../src/server/content/services.ts';
import { archiveEntity, listRevisions, publishEntity, restoreRevision, unarchiveEntity, unpublishEntity } from '../../src/server/publishing/engine.ts';
import { loadPublishedContent } from '../../src/server/publishing/public-content.ts';
import { bySlug, makeActor, resetDb, seed, testDb } from './helpers.ts';

let actor: Actor;
const publicService = async (slug: string) => (await loadPublishedContent(testDb)).services.find((s) => s.slug === slug);
const draftOf = async (slug: string) => serviceDraftFromRow(await bySlug(slug), (await testDb.serviceRelation.findMany({ where: { serviceId: (await bySlug(slug)).id }, orderBy: { position: 'asc' } })).map((r) => r.relatedId));

describe('publication workflow', () => {
  beforeEach(async () => {
    await resetDb();
    await seed();
    actor = await makeActor();
  });

  it('a saved draft never changes the public website until it is published', async () => {
    const s = await bySlug('tax-advisory');
    const saved = await saveServiceDraft(testDb, actor, s.id, s.version, { ...(await draftOf('tax-advisory')), title: 'Tax Advisory Draft' });
    expect(saved).toMatchObject({ ok: true, hasUnpublishedChanges: true });
    expect((await publicService('tax-advisory'))?.title).toBe(s.title);

    const published = await publishEntity(testDb, actor, 'SERVICE', s.id, (await bySlug('tax-advisory')).version);
    expect(published).toMatchObject({ ok: true, revisionNumber: 2 });
    expect((await publicService('tax-advisory'))?.title).toBe('Tax Advisory Draft');
    expect((await bySlug('tax-advisory')).hasUnpublishedChanges).toBe(false);
    expect(await testDb.activityLog.count({ where: { action: 'PUBLISH', entityId: s.id, actorId: actor.id } })).toBe(1);
  });

  it('saving the published values again clears "unpublished changes"', async () => {
    const s = await bySlug('tax-advisory');
    const draft = await draftOf('tax-advisory');
    const changed = await saveServiceDraft(testDb, actor, s.id, s.version, { ...draft, summary: `${draft.summary} More.` });
    expect(changed).toMatchObject({ ok: true, hasUnpublishedChanges: true });
    const back = await saveServiceDraft(testDb, actor, s.id, changed.ok ? changed.version : 0, draft);
    expect(back).toMatchObject({ ok: true, hasUnpublishedChanges: false });
  });

  it('rejects a stale version (two tabs) without writing anything', async () => {
    const s = await bySlug('tax-advisory');
    const draft = await draftOf('tax-advisory');
    expect((await saveServiceDraft(testDb, actor, s.id, s.version, { ...draft, title: 'First tab' })).ok).toBe(true);
    const stale = await saveServiceDraft(testDb, actor, s.id, s.version, { ...draft, title: 'Second tab' });
    expect(stale).toMatchObject({ ok: false, conflict: true });
    expect((await bySlug('tax-advisory')).title).toBe('First tab');
    expect(await publishEntity(testDb, actor, 'SERVICE', s.id, s.version)).toMatchObject({ ok: false, conflict: true });
  });

  it('locks the slug after the first publication', async () => {
    const s = await bySlug('tax-advisory');
    const r = await saveServiceDraft(testDb, actor, s.id, s.version, { ...(await draftOf('tax-advisory')), slug: 'tax-advice' });
    expect(r).toMatchObject({ ok: false });
    expect(r.ok ? {} : r.errors).toHaveProperty('slug');
  });

  it('refuses to publish an incomplete draft and leaves the public version untouched', async () => {
    const s = await bySlug('tax-advisory');
    const draft = await draftOf('tax-advisory');
    const saved = await saveServiceDraft(testDb, actor, s.id, s.version, { ...draft, scope: draft.scope.slice(0, 2), title: 'Broken' });
    expect(saved.ok).toBe(true);
    const before = await testDb.contentRevision.count();
    const r = await publishEntity(testDb, actor, 'SERVICE', s.id, saved.ok ? saved.version : 0);
    expect(r).toMatchObject({ ok: false });
    expect(r.ok ? {} : r.errors).toHaveProperty('scope');
    expect(await testDb.contentRevision.count()).toBe(before);
    expect((await publicService('tax-advisory'))?.title).toBe(s.title);
  });

  it('unpublish and archive remove the public page; unarchive returns a draft, not a publication', async () => {
    let s = await bySlug('tax-advisory');
    expect((await unpublishEntity(testDb, actor, 'SERVICE', s.id, s.version)).ok).toBe(true);
    expect(await publicService('tax-advisory')).toBeUndefined();

    s = await bySlug('tax-advisory');
    expect((await publishEntity(testDb, actor, 'SERVICE', s.id, s.version)).ok).toBe(true);
    s = await bySlug('tax-advisory');
    expect((await archiveEntity(testDb, actor, 'SERVICE', s.id, s.version)).ok).toBe(true);
    expect(await publicService('tax-advisory')).toBeUndefined();
    s = await bySlug('tax-advisory');
    expect(await publishEntity(testDb, actor, 'SERVICE', s.id, s.version)).toMatchObject({ ok: false });
    expect((await unarchiveEntity(testDb, actor, 'SERVICE', s.id, s.version)).ok).toBe(true);
    expect((await bySlug('tax-advisory')).status).toBe('DRAFT');
    expect(await publicService('tax-advisory')).toBeUndefined();
  });

  it('restoring a revision publishes it as a NEW revision and keeps the history', async () => {
    const original = await bySlug('tax-advisory');
    const saved = await saveServiceDraft(testDb, actor, original.id, original.version, { ...(await draftOf('tax-advisory')), title: 'Second version' });
    await publishEntity(testDb, actor, 'SERVICE', original.id, saved.ok ? saved.version : 0);
    const history = await listRevisions(testDb, 'SERVICE', original.id);
    expect(history.map((h) => h.revisionNumber)).toEqual([2, 1]);

    const first = history.find((h) => h.revisionNumber === 1)!;
    const r = await restoreRevision(testDb, actor, 'SERVICE', original.id, first.id, (await bySlug('tax-advisory')).version);
    expect(r).toMatchObject({ ok: true, revisionNumber: 3 });
    expect((await publicService('tax-advisory'))?.title).toBe(original.title);
    expect((await bySlug('tax-advisory')).title).toBe(original.title);
    expect((await listRevisions(testDb, 'SERVICE', original.id)).map((h) => [h.revisionNumber, h.note])).toEqual([
      [3, 'Restored from revision 1'], [2, 'Published'], [1, 'Imported from the website configuration'],
    ]);
    expect(await testDb.activityLog.count({ where: { action: 'RESTORE_REVISION', entityId: original.id } })).toBe(1);
  });

  it('revisions and the activity log are append-only at database level', async () => {
    const rev = await testDb.contentRevision.findFirstOrThrow();
    await expect(testDb.contentRevision.update({ where: { id: rev.id }, data: { note: 'tampered' } })).rejects.toThrow(/append-only/);
    await expect(testDb.contentRevision.delete({ where: { id: rev.id } })).rejects.toThrow(/append-only/);
    const log = await testDb.activityLog.findFirstOrThrow();
    await expect(testDb.activityLog.update({ where: { id: log.id }, data: { summary: 'tampered' } })).rejects.toThrow(/append-only/);
    await expect(testDb.activityLog.deleteMany({})).rejects.toThrow(/append-only/);
  });

  it('deleting a category with services requires a target and republishes them there', async () => {
    const source = await testDb.serviceCategory.findUniqueOrThrow({ where: { slug: 'tax' } });
    const target = await testDb.serviceCategory.findFirstOrThrow({ where: { slug: { not: 'tax' } }, orderBy: { displayOrder: 'asc' } });
    const moved = await testDb.service.findMany({ where: { categoryId: source.id } });
    expect(moved.length).toBeGreaterThan(0);
    expect((await deleteCategory(testDb, actor, source.id, null)).ok).toBe(false);

    expect((await deleteCategory(testDb, actor, source.id, target.id)).ok).toBe(true);
    const c = await loadPublishedContent(testDb);
    for (const m of moved) expect(c.services.find((s) => s.slug === m.slug)?.categoryId).toBe(target.slug);
    expect(c.categories.some((x) => x.id === 'tax')).toBe(false);
  });

  it('an approved article appears on the public site only once published, and its slug 404s before that', async () => {
    const category = await testDb.articleCategory.findFirstOrThrow({ orderBy: { displayOrder: 'asc' } });
    const input = {
      title: 'Understanding APIT in 2026', slug: 'understanding-apit-2026', excerpt: 'What changes for employers this year.',
      body: [{ type: 'heading', level: 2, text: 'Overview' }, { type: 'paragraph', text: 'Employers deduct **APIT** monthly. See [the IRD](https://www.ird.gov.lk).' }],
      categoryId: category.id, featuredImageMediaId: null, featuredImageAlt: '', author: 'SDMC', reviewer: 'A. Reviewer',
      references: [{ label: 'Inland Revenue Department', url: 'https://www.ird.gov.lk' }], publishedDate: '2026-11-01', reviewedDate: '2026-11-15',
      taxYear: '2026/27', seoTitle: '', seoDescription: '', approved: false,
    };
    const created = await createArticle(testDb, actor, input);
    expect(created.ok).toBe(true);
    const id = created.ok ? created.id : '';
    expect((await loadPublishedContent(testDb)).articles).toEqual([]);

    // Professional approval is required before publication.
    expect(await publishEntity(testDb, actor, 'ARTICLE', id, created.ok ? created.version : 0)).toMatchObject({ ok: false });
    const approved = await saveArticleDraft(testDb, actor, id, created.ok ? created.version : 0, { ...input, approved: true });
    expect(approved.ok).toBe(true);
    expect((await publishEntity(testDb, actor, 'ARTICLE', id, approved.ok ? approved.version : 0)).ok).toBe(true);
    const articles = (await loadPublishedContent(testDb)).articles;
    expect(articles.map((a) => a.slug)).toEqual(['understanding-apit-2026']);
    expect(articles[0]?.body[1]).toEqual({ type: 'paragraph', text: 'Employers deduct **APIT** monthly. See [the IRD](https://www.ird.gov.lk).' });
  });
});
