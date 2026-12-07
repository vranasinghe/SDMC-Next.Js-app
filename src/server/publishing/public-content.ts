import { loadConfig, readFixtureArticles } from '../../config/load.ts';
import { buildContent, interpolate } from '../../config/repositories.ts';
import type { Content, ContentExtras, FaqItem, PhotoRef } from '../../config/repositories.ts';
import type { SdmcConfig } from '../../config/schemas/index.ts';
import type { ArticleBlock } from '../../lib/content/article-body.ts';
import { getEnv } from '../../lib/env.ts';
import type { Env } from '../../lib/env.ts';
import { ContentStatus } from '../../generated/prisma/enums.ts';
import type { Db } from '../db/client.ts';
import {
  articleSnapshotSchema, consultantSnapshotSchema, faqSnapshotSchema, industrySnapshotSchema, serviceSnapshotSchema,
} from '../content/schemas.ts';
import type { ImageRef } from '../content/schemas.ts';
import { mediaPath } from '../storage/media-url.ts';

// The public website's content: developer-controlled static configuration + the PUBLISHED
// revision snapshots from the database, assembled into the same `Content` model the components
// already use (docs/admin/01_ARCHITECTURE.md §4). Drafts, archived records and admin-only fields
// (internal notes, approval notes, versions) never enter this object.
//
// Read on every request (no process-level cache), so a publication is visible on the next page
// load without a rebuild. Callers wrap it in React cache() to share one read per request.

type Published<T> = { id: string; snapshot: T; displayOrder: number };

/** Admin preview: one item's draft snapshot shown in place of (or in addition to) its published one. */
export interface PreviewOverride { type: 'SERVICE' | 'INDUSTRY' | 'CONSULTANT' | 'ARTICLE' | 'FAQ'; id: string; snapshot: unknown; displayOrder: number }

export async function loadPublishedContent(database: Db, env: Env = getEnv(), preview?: PreviewOverride): Promise<Content> {
  const { config: base } = loadConfig();
  const published = { status: ContentStatus.PUBLISHED, publishedRevisionId: { not: null } } as const;
  const rev = { publishedRevision: { select: { snapshot: true } } } as const;

  const [categories, serviceRows, industryRows, consultantRows, faqRows, articleRows, articleCategories] = await Promise.all([
    database.serviceCategory.findMany({ orderBy: { displayOrder: 'asc' }, include: { imageMedia: true } }),
    database.service.findMany({ where: published, orderBy: [{ displayOrder: 'asc' }, { title: 'asc' }], select: { id: true, displayOrder: true, ...rev } }),
    database.industry.findMany({ where: published, orderBy: { displayOrder: 'asc' }, select: { id: true, displayOrder: true, ...rev } }),
    database.consultant.findMany({ where: published, orderBy: { displayOrder: 'asc' }, select: { id: true, displayOrder: true, ...rev } }),
    database.faq.findMany({ where: published, orderBy: { displayOrder: 'asc' }, select: { id: true, displayOrder: true, ...rev } }),
    database.article.findMany({ where: published, select: { id: true, ...rev } }),
    database.articleCategory.findMany({ orderBy: { displayOrder: 'asc' } }),
  ]);

  const parse = <T>(rows: ReadonlyArray<{ id: string; displayOrder?: number; publishedRevision: { snapshot: unknown } | null }>, schema: { safeParse(v: unknown): { success: true; data: T } | { success: false } }, kind: string) =>
    rows.flatMap((r): Array<Published<T>> => {
      const p = schema.safeParse(r.publishedRevision?.snapshot);
      if (p.success) return [{ id: r.id, snapshot: p.data, displayOrder: r.displayOrder ?? 0 }];
      console.error(`[public-content] skipped invalid published ${kind} snapshot ${r.id}`);
      return [];
    });

  type Row = { id: string; displayOrder?: number; publishedRevision: { snapshot: unknown } | null };
  const inject = <R extends Row>(rows: R[], type: PreviewOverride['type']): R[] => {
    if (!preview || preview.type !== type) return rows;
    const row = { id: preview.id, displayOrder: preview.displayOrder, publishedRevision: { snapshot: preview.snapshot } } as R;
    const others = rows.filter((r) => r.id !== preview.id);
    return [...others, row].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
  };

  const services = parse(inject(serviceRows, 'SERVICE'), serviceSnapshotSchema, 'service');
  const industries = parse(inject(industryRows, 'INDUSTRY'), industrySnapshotSchema, 'industry');
  const consultants = parse(inject(consultantRows, 'CONSULTANT'), consultantSnapshotSchema, 'consultant');
  const faqs = parse(inject(faqRows, 'FAQ'), faqSnapshotSchema, 'faq');
  const articles = parse(inject(articleRows, 'ARTICLE'), articleSnapshotSchema, 'article');

  // Images referenced by published snapshots (one query).
  const mediaIds = new Set<string>();
  const addImage = (i: ImageRef | null) => { if (i) mediaIds.add(i.mediaId); };
  services.forEach((s) => addImage(s.snapshot.image));
  industries.forEach((s) => addImage(s.snapshot.image));
  consultants.forEach((s) => addImage(s.snapshot.portrait));
  articles.forEach((s) => addImage(s.snapshot.featuredImage));
  const media = new Map((mediaIds.size ? await database.mediaAsset.findMany({ where: { id: { in: [...mediaIds] } } }) : []).map((m) => [m.id, m]));
  const photo = (ref: ImageRef | null, sizes = '100vw'): PhotoRef | null => {
    const m = ref ? media.get(ref.mediaId) : undefined;
    if (!ref || !m) return null;
    const src = mediaPath(m);
    return { id: `media-${m.id}`, src, width: m.width, height: m.height, alt: ref.alt, focal: '50% 50%', sources: [{ path: src, width: m.width, height: m.height, bytes: m.byteSize }], sizes, mobile: null, decorative: false };
  };

  // Services: only those whose category exists; categories only when they have a published service.
  const categoryById = new Map(categories.map((c) => [c.id, c]));
  const liveServices = services.filter((s) => categoryById.has(s.snapshot.categoryId));
  const serviceSlugById = new Map(liveServices.map((s) => [s.id, s.snapshot.slug]));
  const usedCategories = categories.filter((c) => liveServices.some((s) => s.snapshot.categoryId === c.id));

  const extras: {
    servicePhotos: Map<string, PhotoRef>; categoryPhotos: Map<string, PhotoRef>; serviceFaqs: Map<string, FaqItem[]>; relatedOverrides: Map<string, string[]>;
    serviceIcons: Map<string, string>; articleBodies: Map<string, readonly ArticleBlock[]>; articleImages: Map<string, PhotoRef>; articleSeo: Map<string, { title?: string; description?: string }>;
  } = { servicePhotos: new Map(), categoryPhotos: new Map(), serviceFaqs: new Map(), relatedOverrides: new Map(), serviceIcons: new Map(), articleBodies: new Map(), articleImages: new Map(), articleSeo: new Map() };

  // Category images are live records (loaded with the categories).
  for (const c of usedCategories) {
    if (!c.imageMedia) continue;
    media.set(c.imageMedia.id, c.imageMedia);
    const p = photo({ mediaId: c.imageMedia.id, alt: c.imageAlt });
    if (p) extras.categoryPhotos.set(c.slug, p);
  }

  const resolve = (text: string, where: string) => {
    try { return interpolate(text, base, where); } catch { return text.replace(/\{\{[^}]*\}\}/g, ''); }
  };

  // FAQs grouped by service once (O(services + FAQs)) instead of filtering the whole list for every
  // service, twice. Insertion keeps the displayOrder sort of the query.
  const faqsByService = new Map<string | null, typeof faqs>();
  for (const f of faqs) {
    const list = faqsByService.get(f.snapshot.serviceId);
    if (list) list.push(f);
    else faqsByService.set(f.snapshot.serviceId, [f]);
  }
  const faqsOf = (serviceId: string | null) => faqsByService.get(serviceId) ?? [];

  for (const s of liveServices) {
    const p = photo(s.snapshot.image);
    if (p) extras.servicePhotos.set(s.snapshot.slug, p);
    if (s.snapshot.icon) extras.serviceIcons.set(s.snapshot.slug, s.snapshot.icon);
    const related = s.snapshot.relatedServiceIds.map((id) => serviceSlugById.get(id)).filter((x): x is string => !!x);
    if (related.length) extras.relatedOverrides.set(s.snapshot.slug, related);
    extras.serviceFaqs.set(
      s.snapshot.slug,
      faqsOf(s.id).map((f) => ({ id: f.snapshot.key, question: f.snapshot.question, answer: resolve(f.snapshot.answer, `faq ${f.snapshot.key}`) })),
    );
  }

  const categoryTitleById = new Map(articleCategories.map((c) => [c.id, c.title]));
  const liveArticles = articles.filter((a) => categoryTitleById.has(a.snapshot.categoryId));
  for (const a of liveArticles) {
    extras.articleBodies.set(a.snapshot.slug, a.snapshot.body);
    const p = photo(a.snapshot.featuredImage, '(min-width: 992px) 66vw, 100vw');
    if (p) extras.articleImages.set(a.snapshot.slug, p);
    extras.articleSeo.set(a.snapshot.slug, { ...(a.snapshot.seoTitle ? { title: a.snapshot.seoTitle } : {}), ...(a.snapshot.seoDescription ? { description: a.snapshot.seoDescription } : {}) });
  }

  const config: SdmcConfig = {
    ...base,
    services: {
      ...base.services,
      categories: usedCategories.map((c) => ({
        id: c.slug, title: c.title, short: c.shortTitle, summary: c.description, icon: c.icon, order: c.displayOrder,
        image: c.imagePath ?? 'assets/images/services/tax.svg', imageIsPlaceholder: c.imageIsPlaceholder,
      })),
      services: liveServices.map(({ snapshot: s }) => ({
        number: s.number, slug: s.slug, categoryId: categoryById.get(s.categoryId)?.slug ?? '', title: s.title, summary: s.summary, approval: s.approvalStatus,
      })),
    },
    'service-details': {
      ...base['service-details'],
      details: Object.fromEntries(liveServices.map(({ id, snapshot: s }) => [s.slug, {
        seoTitle: s.seoTitle, seoDescription: s.seoDescription, intro: s.introduction, audience: s.audience, scope: s.scope, benefits: s.benefits,
        faqs: faqsOf(id).map((f) => ({ q: f.snapshot.question, a: f.snapshot.answer })),
        ...(s.scopeNote ? { scopeNote: s.scopeNote } : {}),
      }])),
    },
    industries: {
      ...base.industries,
      industries: industries.map(({ snapshot: i }) => {
        const p = photo(i.image);
        return {
          id: i.slug, title: i.title, icon: i.icon, summary: i.summary, text: i.description,
          image: p ? p.src : (i.imagePath ?? 'assets/images/industries/services.svg'), imageIsPlaceholder: p ? false : i.imageIsPlaceholder,
          serviceSlugs: i.serviceIds.map((id) => serviceSlugById.get(id)).filter((x): x is string => !!x),
        };
      }),
    },
    consultants: {
      consultants: consultants.map(({ snapshot: c }) => {
        const p = photo(c.portrait);
        return {
          id: c.slug, name: c.name, designation: c.designation, initials: c.initials, photo: p ? p.src : null,
          placeholder: c.placeholderPath ?? 'assets/images/consultants/sachith-sandamanna.svg', photoAlt: c.portrait?.alt ?? `${c.name}, ${c.designation}`,
          bio: c.biography, qualifications: c.qualifications, memberships: c.memberships, note: '',
        };
      }),
    },
    faqs: {
      ...base.faqs,
      faqs: faqsOf(null).map((f) => ({ id: f.snapshot.key, question: f.snapshot.question, answer: f.snapshot.answer })),
    },
    articles: {
      ...base.articles,
      categories: articleCategories.map((c) => c.title),
      articles: liveArticles.map(({ snapshot: a }) => ({
        slug: a.slug, title: a.title, category: categoryTitleById.get(a.categoryId) ?? '', excerpt: a.excerpt, date: a.publishedDate, reviewedDate: a.reviewedDate,
        ...(a.taxYear ? { taxYear: a.taxYear } : {}), reviewer: a.reviewer, approved: true, body: [], references: a.references,
      })),
    },
  };

  const fixtures = env.fixtures ? readFixtureArticles(undefined, config.articles.categories) : [];
  return buildContent(config, env, fixtures, extras as ContentExtras);
}
