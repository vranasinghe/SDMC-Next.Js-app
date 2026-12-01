import { describe, expect, it } from 'vitest';
import { articleBodySchema, inlineProblems } from '../../src/lib/content/article-body.ts';
import { RESERVED_SLUGS, slugSchema, slugify } from '../../src/lib/content/slug.ts';
import {
  articleSnapshotSchema, consultantDraftSchema, consultantSnapshotSchema, faqDraftSchema, faqSnapshotSchema, fieldErrors,
  industryDraftSchema, industrySnapshotSchema, serviceDraftSchema, serviceSnapshotSchema,
} from '../../src/server/content/schemas.ts';
import type { z } from 'zod';

// Validation rules of every content type (brief §26): drafts may be incomplete but never unsafe;
// publication snapshots must be complete.

const errorsOf = (schema: z.ZodType, value: unknown) => {
  const r = schema.safeParse(value);
  return r.success ? {} : fieldErrors(r.error);
};

const service = {
  slug: 'tax-advisory', categoryId: 'cat1', number: '07', title: 'Tax Advisory', summary: 'Short.',
  introduction: ['Intro.'], scope: Array.from({ length: 4 }, (_, i) => ({ icon: 'bi-check2-circle', title: `S${i}`, text: 'T' })),
  scopeNote: null, audience: ['SMEs'], benefits: ['Fewer surprises'], relatedServiceIds: [], icon: null, image: null,
  seoTitle: 'Tax Advisory | SDMC', seoDescription: 'A meta description that is comfortably longer than fifty characters.', approvalStatus: 'approved', approvalNote: null,
};

describe('safe slug handling', () => {
  it('accepts lower-case words joined by single hyphens and refuses everything else', () => {
    expect(slugSchema.safeParse('tax-advisory').success).toBe(true);
    for (const bad of ['Tax', 'tax--advisory', '-tax', 'tax_advisory', 'tax advisory', '../etc', 'a', 'x'.repeat(81), 'tax/advisory']) expect(slugSchema.safeParse(bad).success, bad).toBe(false);
  });
  it('refuses reserved route names', () => {
    for (const r of RESERVED_SLUGS) expect(slugSchema.safeParse(r).success, r).toBe(false);
  });
  it('derives a safe slug from a title', () => {
    expect(slugify('Tax Advisory & Compliance')).toBe('tax-advisory-and-compliance');
    expect(slugSchema.safeParse(slugify('  Ünïcode — Café 2026! ')).success).toBe(true);
  });
});

describe('service validation', () => {
  it('a complete service can be published', () => {
    expect(errorsOf(serviceSnapshotSchema, service)).toEqual({});
  });
  it('publication needs exactly four scope items, an introduction, a 50-character meta description', () => {
    const e = errorsOf(serviceSnapshotSchema, { ...service, scope: service.scope.slice(0, 3), introduction: [], seoDescription: 'Too short.' });
    expect(Object.keys(e)).toEqual(expect.arrayContaining(['scope', 'introduction', 'seoDescription']));
  });
  it('a draft may be incomplete but not malformed', () => {
    const draft = { title: 'T', slug: 'tt', categoryId: 'c', number: '07', summary: '', introduction: [], scope: [], scopeNote: null, audience: [], benefits: [], relatedServiceIds: [], icon: null, imageMediaId: null, imageAlt: '', seoTitle: '', seoDescription: '', approvalStatus: 'draft', approvalNote: null };
    expect(errorsOf(serviceDraftSchema, draft)).toEqual({});
    expect(Object.keys(errorsOf(serviceDraftSchema, { ...draft, number: '7' }))).toContain('number');
    expect(Object.keys(errorsOf(serviceDraftSchema, { ...draft, relatedServiceIds: ['a', 'b', 'c', 'd'] }))).toContain('relatedServiceIds');
    expect(Object.keys(errorsOf(serviceDraftSchema, { ...draft, unexpected: true }))).not.toHaveLength(0);
  });
});

describe('industry validation', () => {
  const industry = { slug: 'retail', title: 'Retail', summary: 'S', description: 'D', icon: 'bi-shop', imagePath: null, imageIsPlaceholder: false, image: null, serviceIds: ['s1'], approvalStatus: 'draft' };
  it('publication needs a description and at least one related service', () => {
    expect(errorsOf(industrySnapshotSchema, industry)).toEqual({});
    expect(Object.keys(errorsOf(industrySnapshotSchema, { ...industry, description: ' ', serviceIds: [] }))).toEqual(expect.arrayContaining(['description', 'serviceIds']));
  });
  it('icons come from the approved set only', () => {
    expect(Object.keys(errorsOf(industryDraftSchema, { title: 'R', slug: 'rr', summary: '', description: '', icon: 'javascript:alert(1)', imageMediaId: null, imageAlt: '', serviceIds: [], approvalStatus: 'draft' }))).toContain('icon');
  });
});

describe('consultant validation', () => {
  it('publication needs a designation and capital initials', () => {
    const c = { slug: 'jane', name: 'Jane', designation: 'Partner', biography: null, qualifications: [], memberships: [], initials: 'JD', portrait: null, placeholderPath: null };
    expect(errorsOf(consultantSnapshotSchema, c)).toEqual({});
    expect(Object.keys(errorsOf(consultantSnapshotSchema, { ...c, designation: '', initials: 'jd' }))).toEqual(expect.arrayContaining(['designation', 'initials']));
  });
  it('draft initials are letters only, at most four', () => {
    const d = { name: 'Jane', slug: 'jane', designation: '', biography: null, qualifications: [], memberships: [], initials: 'J1', portraitMediaId: null, portraitAlt: '', internalNote: '' };
    expect(Object.keys(errorsOf(consultantDraftSchema, d))).toContain('initials');
    expect(Object.keys(errorsOf(consultantDraftSchema, { ...d, initials: 'ABCDE' }))).toContain('initials');
  });
});

describe('article validation', () => {
  const article = {
    slug: 'vat-guide', title: 'VAT guide', excerpt: 'E', body: [{ type: 'paragraph', text: 'Body.' }], categoryId: 'c', featuredImage: null, author: null,
    reviewer: 'Reviewed by a Chartered Accountant', references: [], publishedDate: '2026-12-01', reviewedDate: '2026-12-01', taxYear: null, seoTitle: null, seoDescription: null, approved: true,
  };
  it('publication needs a body, a reviewer, valid dates and professional approval', () => {
    expect(errorsOf(articleSnapshotSchema, article)).toEqual({});
    const e = errorsOf(articleSnapshotSchema, { ...article, body: [], reviewer: '', publishedDate: '2026-02-30', approved: false });
    expect(Object.keys(e)).toEqual(expect.arrayContaining(['body', 'reviewer', 'publishedDate', 'approved']));
  });
  it('references must be https addresses', () => {
    expect(Object.keys(errorsOf(articleSnapshotSchema, { ...article, references: [{ label: 'IRD', url: 'http://www.ird.gov.lk' }] }))).toContain('references.0.url');
  });
  it('article text refuses unsafe links and markup is never HTML', () => {
    expect(inlineProblems('See [here](javascript:alert(1))')).not.toHaveLength(0);
    expect(inlineProblems('See [IRD](https://www.ird.gov.lk) and [us](/services)')).toEqual([]);
    expect(articleBodySchema.safeParse([{ type: 'paragraph', text: 'x [a](data:text/html,1)' }]).success).toBe(false);
    expect(articleBodySchema.safeParse([{ type: 'html', text: '<script>' }]).success).toBe(false);
  });
});

describe('FAQ validation', () => {
  it('answers may only use the allowed placeholders', () => {
    expect(errorsOf(faqDraftSchema, { question: 'Q?', answer: 'Call {{ contact.telephone.display }}.', serviceId: null })).toEqual({});
    expect(Object.keys(errorsOf(faqDraftSchema, { question: 'Q?', answer: 'Call {{ secrets.db }}.', serviceId: null }))).toContain('answer');
  });
  it('a published FAQ needs a question and an answer', () => {
    expect(Object.keys(errorsOf(faqSnapshotSchema, { key: 'q1', question: '', answer: '', serviceId: null }))).toEqual(expect.arrayContaining(['question', 'answer']));
  });
});
