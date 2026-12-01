import { beforeEach, describe, expect, it } from 'vitest';
import { getStaticContent } from '../../src/config/index.ts';
import { deleteArticleCategory } from '../../src/server/content/articles.ts';
import { saveServiceDraft, serviceDraftFromRow } from '../../src/server/content/services.ts';
import { loadPublishedContent } from '../../src/server/publishing/public-content.ts';
import { bySlug, makeActor, resetDb, seed, testDb } from './helpers.ts';

describe('configuration import (npm run db:seed)', () => {
  beforeEach(resetDb);

  it('imports today\'s website content as published revision 1, with slugs, order and approval flags preserved', async () => {
    const report = await seed();
    expect(report.publishFailures).toEqual([]);
    expect(report.created).toEqual({ 'service-category': 6, service: 11, faq: 29, industry: 6, consultant: 1, 'article-category': 7 });

    const c = getStaticContent();
    const services = await testDb.service.findMany({ orderBy: { displayOrder: 'asc' } });
    expect(services.map((s) => s.slug)).toEqual(c.services.map((s) => s.slug));
    expect(services.every((s) => s.status === 'PUBLISHED' && s.publishedRevisionId && !s.hasUnpublishedChanges)).toBe(true);
    // Professional approval is kept apart from publication status.
    expect(services.map((s) => s.approvalStatus)).toEqual(c.config.services.services.map((s) => (s.approval === 'approved' ? 'approved' : 'draft')));
    expect((await testDb.serviceCategory.findMany({ orderBy: { displayOrder: 'asc' } })).map((x) => x.slug)).toEqual(c.categories.map((x) => x.id));
    expect(await testDb.industry.count({ where: { status: 'PUBLISHED' } })).toBe(6);
    expect(await testDb.faq.count({ where: { status: 'PUBLISHED' } })).toBe(29);
    expect(await testDb.articleCategory.count()).toBe(7);
    expect(await testDb.article.count()).toBe(0); // nothing invented

    const consultant = await testDb.consultant.findFirstOrThrow();
    expect(consultant.portraitMediaId).toBeNull(); // the placeholder stays; no photo is invented
    expect(consultant.placeholderPath).toBeTruthy();

    const revisions = await testDb.contentRevision.findMany();
    expect(revisions).toHaveLength(11 + 29 + 6 + 1);
    expect(revisions.every((r) => r.revisionNumber === 1 && r.createdById === null)).toBe(true);
    expect(await testDb.activityLog.count({ where: { action: 'IMPORT' } })).toBe(1);
  });

  it('the public website built from the database equals the static website', async () => {
    await seed();
    const fromDb = await loadPublishedContent(testDb);
    const fromConfig = getStaticContent();
    expect(fromDb.categories).toEqual(fromConfig.categories);
    // Admin-only review notes (approvalNote, consultant note) are deliberately kept out of public content.
    const publicOnly = <T extends object>(xs: readonly T[], key: string) => xs.map((x) => Object.fromEntries(Object.entries(x).filter(([k]) => k !== key)));
    expect(fromDb.services).toEqual(publicOnly(fromConfig.services, 'approvalNote'));
    expect(fromDb.services.some((x) => 'approvalNote' in x)).toBe(false);
    expect([...fromDb.related]).toEqual([...fromConfig.related]);
    expect(fromDb.industries).toEqual(fromConfig.industries);
    expect(fromDb.faqs).toEqual(fromConfig.faqs);
    expect(fromDb.config.consultants.consultants).toEqual(fromConfig.config.consultants.consultants.map((x) => ({ ...x, note: '' })));
    expect(fromDb.config['service-details']).toEqual(fromConfig.config['service-details']);
    expect(fromDb.articles).toEqual([]);
  });

  it('is idempotent: a second run creates nothing', async () => {
    await seed();
    const again = await seed();
    expect(again.created).toEqual({});
    expect(again.skipped).toEqual({ 'service-category': 6, service: 11, faq: 29, industry: 6, consultant: 1, 'article-category': 7 });
    expect(await testDb.service.count()).toBe(11);
    expect(await testDb.contentRevision.count()).toBe(47);
    expect(await testDb.activityLog.count({ where: { action: 'IMPORT' } })).toBe(1);
  });

  it('never overwrites the owner\'s edits or brings back what the owner deleted', async () => {
    await seed();
    const actor = await makeActor();
    const s = await bySlug('tax-advisory');
    const saved = await saveServiceDraft(testDb, actor, s.id, s.version, { ...serviceDraftFromRow(s), title: 'Tax Advisory (edited)' });
    expect(saved.ok).toBe(true);
    const category = await testDb.articleCategory.findFirstOrThrow({ orderBy: { displayOrder: 'asc' } });
    expect((await deleteArticleCategory(testDb, actor, category.id)).ok).toBe(true);

    await seed();
    expect((await bySlug('tax-advisory')).title).toBe('Tax Advisory (edited)');
    expect(await testDb.articleCategory.count()).toBe(6);
    expect(await testDb.articleCategory.findUnique({ where: { slug: category.slug } })).toBeNull();
  });
});
