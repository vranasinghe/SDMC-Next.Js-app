import { fromLegacyBody } from '../lib/content/article-body.ts';
import type { ArticleBlock } from '../lib/content/article-body.ts';
import { toRoute } from '../lib/routing/legacy.ts';
import type { Env } from '../lib/env.ts';
import type { Article, Photo, SdmcConfig } from './schemas/index.ts';
import { CATEGORY_PHOTO_IDS, SLOT_PHOTO_IDS } from './rules.ts';

// Typed, derived content model. Pure functions of (validated config, environment), so they are
// testable without the file system. Ordering, filtering and related-content rules reproduce
// sdmc/build/build.mjs derive()/deriveArticles() exactly (tests/integration/parity.test.ts).
// Hrefs are Next.js routes (`/services/tax-advisory`); legacy `.html` hrefs never leave this layer.

type Base = SdmcConfig['services']['services'][number];
type Detail = SdmcConfig['service-details']['details'][string];
type CategoryBase = SdmcConfig['services']['categories'][number];

export interface PhotoRef extends Photo {
  readonly sizes: string;
}

export interface FaqItem {
  readonly id: string;
  readonly question: string;
  readonly answer: string;
}

export interface Service extends Base, Detail {
  readonly href: string;
  readonly photo: PhotoRef | null;
  readonly categoryTitle: string;
  readonly categoryIcon: string;
  readonly categoryHref: string;
  readonly faqItems: readonly FaqItem[];
}

export interface ServiceCategory extends CategoryBase {
  readonly href: string;
  readonly photo: PhotoRef | null;
  readonly serviceSlugs: readonly string[];
  readonly countLabel: string;
}

export interface RelatedService {
  readonly slug: string;
  readonly title: string;
  readonly summary: string;
  readonly href: string;
  readonly icon: string;
  readonly categoryTitle: string;
}

export interface Industry extends Omit<SdmcConfig['industries']['industries'][number], 'serviceSlugs'> {
  readonly serviceSlugs: readonly string[];
  readonly relatedServices: ReadonlyArray<{ slug: string; title: string; href: string }>;
}

export interface PublishedArticle extends Required<Pick<Article, 'slug' | 'title' | 'category' | 'excerpt' | 'date' | 'reviewedDate'>> {
  /** Structured blocks (legacy { heading?, text } bodies are converted). */
  readonly body: readonly ArticleBlock[];
  readonly image: PhotoRef | null;
  readonly seoTitle?: string;
  readonly seoDescription?: string;
  readonly taxYear?: string;
  readonly reviewer?: string;
  readonly references: NonNullable<Article['references']>;
  readonly href: string;
  readonly dateDisplay: string;
  readonly reviewedDisplay: string;
  readonly categorySlug: string;
  readonly hasReferences: boolean;
  readonly isFixture: boolean;
  readonly related: ReadonlyArray<{ title: string; href: string; category: string; dateDisplay: string; date: string }>;
}

export interface NavItem {
  readonly id: string;
  readonly label: string;
  readonly href: string;
  readonly children: ReadonlyArray<{ label: string; href: string }>;
}

export interface Content {
  readonly env: Env;
  readonly config: SdmcConfig;
  readonly categories: readonly ServiceCategory[];
  readonly services: readonly Service[];
  readonly related: ReadonlyMap<string, readonly RelatedService[]>;
  readonly industries: readonly Industry[];
  readonly articles: readonly PublishedArticle[];
  readonly faqs: readonly FaqItem[];
}

/**
 * Database-derived additions (src/server/publishing/public-content.ts). All optional: without them
 * buildContent reproduces the static build exactly (tests/integration/parity.test.ts).
 */
export interface ContentExtras {
  /** service slug → owner-selected photograph (replaces photography.json `service-<slug>`). */
  readonly servicePhotos?: ReadonlyMap<string, PhotoRef>;
  /** category id → owner-selected photograph. */
  readonly categoryPhotos?: ReadonlyMap<string, PhotoRef>;
  /** service slug → published FAQs for that service page (replaces service-details faqs). */
  readonly serviceFaqs?: ReadonlyMap<string, readonly FaqItem[]>;
  /** service slug → owner-chosen related service slugs (empty/absent: the automatic rule). */
  readonly relatedOverrides?: ReadonlyMap<string, readonly string[]>;
  /** service slug → icon override (default: the category icon). */
  readonly serviceIcons?: ReadonlyMap<string, string>;
  /** article slug → structured body / featured image / SEO overrides. */
  readonly articleBodies?: ReadonlyMap<string, readonly ArticleBlock[]>;
  readonly articleImages?: ReadonlyMap<string, PhotoRef>;
  readonly articleSeo?: ReadonlyMap<string, { title?: string; description?: string }>;
}

const SERVICE_PHOTO_SIZES = '(min-width: 1200px) 736px, (min-width: 992px) 62vw, 100vw';
const CATEGORY_PHOTO_SIZES = '(min-width: 1200px) 360px, (min-width: 768px) 45vw, 100vw';
export const EXPERTISE_PHOTO_SIZES = '(min-width: 1200px) 350px, (min-width: 768px) 45vw, 100vw';

/** build.mjs photo(): the asset with an optional sizes override, or null when absent. */
export function photoRef(cfg: SdmcConfig, id: string, sizes?: string): PhotoRef | null {
  const p = cfg.photography?.assets[id];
  return p ? { ...p, sizes: sizes ?? p.sizes } : null;
}

export function buildContent(config: SdmcConfig, env: Env, fixtureArticles: readonly Article[] = [], extras: ContentExtras = {}): Content {
  if (fixtureArticles.length && env.isProduction) throw new Error('Fixture articles must never be loaded in production.');
  const details = config['service-details'].details;

  const categories: ServiceCategory[] = [...config.services.categories]
    .sort((a, b) => a.order - b.order)
    .map((c) => {
      const serviceSlugs = config.services.services.filter((s) => s.categoryId === c.id).map((s) => s.slug);
      return {
        ...c,
        href: toRoute(`services.html#${c.id}`),
        photo: withSizes(extras.categoryPhotos?.get(c.id), CATEGORY_PHOTO_SIZES) ?? photoRef(config, `category-${CATEGORY_PHOTO_IDS[c.id] ?? c.id}`, CATEGORY_PHOTO_SIZES),
        serviceSlugs,
        countLabel: `${serviceSlugs.length} ${serviceSlugs.length === 1 ? 'service' : 'services'}`,
      };
    });
  const categoryById = new Map(categories.map((c) => [c.id, c]));

  const services: Service[] = config.services.services.map((s) => {
    const d = details[s.slug];
    const c = categoryById.get(s.categoryId);
    if (!d || !c) throw new Error(`Unvalidated content: ${s.slug}`); // unreachable after validation
    return {
      ...s,
      ...d,
      href: toRoute(`services/${s.slug}.html`),
      photo: withSizes(extras.servicePhotos?.get(s.slug), SERVICE_PHOTO_SIZES) ?? photoRef(config, `service-${s.slug}`, SERVICE_PHOTO_SIZES),
      categoryTitle: c.title,
      categoryIcon: extras.serviceIcons?.get(s.slug) ?? c.icon,
      categoryHref: c.href,
      faqItems: extras.serviceFaqs?.get(s.slug) ?? d.faqs.map((f, i) => ({ id: `${s.slug}-${i + 1}`, question: f.q, answer: f.a })),
    };
  });
  const serviceBySlug = new Map(services.map((s) => [s.slug, s]));

  // Related: same category first, then the first service of every other category, rotated to
  // start at the current category's index; at most 3 (build.mjs derive()).
  const related = new Map<string, RelatedService[]>();
  for (const s of services) {
    const override = (extras.relatedOverrides?.get(s.slug) ?? []).map((slug) => serviceBySlug.get(slug)).filter((o): o is Service => o !== undefined && o.slug !== s.slug);
    const same = services.filter((o) => o.categoryId === s.categoryId && o.slug !== s.slug);
    const others = categories.filter((c) => c.id !== s.categoryId).map((c) => serviceBySlug.get(c.serviceSlugs[0] ?? ''));
    const start = others.length ? categories.findIndex((c) => c.id === s.categoryId) % others.length : 0;
    const rotated = others.slice(start).concat(others.slice(0, start));
    related.set(
      s.slug,
      (override.length ? override : [...same, ...rotated])
        .filter((o): o is Service => o !== undefined)
        .slice(0, 3)
        .map((o) => ({ slug: o.slug, title: o.title, summary: o.summary, href: o.href, icon: o.categoryIcon, categoryTitle: o.categoryTitle })),
    );
  }

  const industries: Industry[] = config.industries.industries.map((i) => ({
    ...i,
    relatedServices: i.serviceSlugs.map((slug) => {
      const sv = serviceBySlug.get(slug);
      if (!sv) throw new Error(`industries.json: unknown service "${slug}" for ${i.id}`); // unreachable after validation
      return { slug, title: sv.title, href: sv.href };
    }),
  }));

  return {
    env,
    config,
    categories,
    services,
    related,
    industries,
    articles: deriveArticles(config.articles.articles, fixtureArticles, extras),
    faqs: config.faqs.faqs.map((f) => ({ id: f.id, question: f.question, answer: interpolate(f.answer, config, `faqs.json: ${f.id}`) })),
  };
}

/** en-GB long date in UTC, as build.mjs fmtDate(). */
export function formatDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

function withSizes(photo: PhotoRef | undefined, sizes: string): PhotoRef | null {
  return photo ? { ...photo, sizes } : null;
}

function deriveArticles(approved: readonly Article[], fixtures: readonly Article[], extras: ContentExtras = {}): PublishedArticle[] {
  const list = [...approved.map((a) => [a, false] as const), ...fixtures.map((a) => [a, true] as const)]
    .map(([a, isFixture]) => {
      // Required fields are guaranteed by the content rules (articleRules).
      const { slug = '', title = '', category = '', excerpt = '', date = '', reviewedDate = '', body = [], references = [], taxYear, reviewer } = a;
      const seo = extras.articleSeo?.get(slug);
      return {
        slug, title, category, excerpt, date, reviewedDate, references,
        body: extras.articleBodies?.get(slug) ?? fromLegacyBody(body),
        image: extras.articleImages?.get(slug) ?? null,
        ...(seo?.title ? { seoTitle: seo.title } : {}),
        ...(seo?.description ? { seoDescription: seo.description } : {}),
        ...(taxYear !== undefined ? { taxYear } : {}),
        ...(reviewer !== undefined ? { reviewer } : {}),
        href: toRoute(`articles/${slug}.html`),
        dateDisplay: formatDate(date),
        reviewedDisplay: formatDate(reviewedDate),
        categorySlug: category.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
        hasReferences: references.length > 0,
        isFixture,
        related: [] as PublishedArticle['related'],
      };
    })
    // Same comparator as build.mjs (newest first; equal dates keep a stable but unspecified order).
    .sort((a, b) => (a.date < b.date ? 1 : -1));
  return list.map((a) => ({
    ...a,
    related: list
      .filter((o) => o.slug !== a.slug && o.category === a.category).slice(0, 3)
      .concat(list.filter((o) => o.slug !== a.slug && o.category !== a.category)).slice(0, 3)
      .map((o) => ({ title: o.title, href: o.href, category: o.category, dateDisplay: o.dateDisplay, date: o.date })),
  }));
}

/** `{{ a.b.c }}` placeholders in FAQ answers resolve against the config, as the static build does. Unknown paths are errors. */
export function interpolate(template: string, config: SdmcConfig, where: string): string {
  return template.replace(/\{\{\s*([\w.-]+)\s*\}\}/g, (_, p: string) => {
    let v: unknown = config;
    for (const key of p.split('.')) v = v !== null && typeof v === 'object' ? (v as Record<string, unknown>)[key] : undefined;
    if (v === undefined) throw new Error(`${where}: unknown placeholder {{ ${p} }}`);
    return v === null ? '' : String(v);
  });
}

// ---------------------------------------------------------------------------- query helpers

export const getSiteConfig = (c: Content) => c.config.site;
export const getBrandConfig = (c: Content) => c.config.brand;
export const getContact = (c: Content) => c.config.contact;
export const getSeo = (c: Content) => c.config.seo;
export const getAllServices = (c: Content) => c.services;
export const getServiceBySlug = (c: Content, slug: string): Service | undefined => c.services.find((s) => s.slug === slug);
export const getServiceCategories = (c: Content) => c.categories;
export const getServicesByCategory = (c: Content, categoryId: string): readonly Service[] => c.services.filter((s) => s.categoryId === categoryId);
export const getRelatedServices = (c: Content, slug: string): readonly RelatedService[] => c.related.get(slug) ?? [];
export const getIndustries = (c: Content) => c.industries;
export const getConsultants = (c: Content) => c.config.consultants.consultants;
export const getPublishedArticles = (c: Content) => c.articles;
export const getArticleBySlug = (c: Content, slug: string): PublishedArticle | undefined => c.articles.find((a) => a.slug === slug);
export const getFAQs = (c: Content) => c.faqs;
export const getPhoto = (c: Content, id: string, sizes?: string) => photoRef(c.config, id, sizes);
export const getSlotPhoto = (c: Content, slot: keyof typeof SLOT_PHOTO_IDS) => photoRef(c.config, SLOT_PHOTO_IDS[slot]);

export function getNavigation(c: Content) {
  const nav = c.config.navigation;
  const dropdowns = { serviceCategories: c.categories.map((x) => ({ label: x.title, href: x.href })) };
  const main: NavItem[] = nav.main.map((item) => ({
    id: item.id,
    label: item.label,
    href: toRoute(item.href),
    children: item.dropdown ? dropdowns[item.dropdown] : [],
  }));
  return {
    main,
    cta: { ...nav.cta, href: toRoute(nav.cta.href) },
    footerQuickLinks: nav.footerQuickLinks.map((l) => ({ ...l, href: toRoute(l.href) })),
    legalLinks: nav.legalLinks.map((l) => ({ ...l, href: toRoute(l.href) })),
  };
}

/**
 * Legal draft publication, as the static build does it today (docs/nextjs/ROUTE_MAPPING.md §6):
 * the draft pages exist only in staging (front-matter `draftOnly`), and the footer shows the
 * legal links only when site.json → legalPagesApproved is true. Unifying the two switches is
 * approval item A-ROUTE-2 and is NOT done here.
 */
export function getLegalPublication(c: Content) {
  return { pagesPublished: !c.env.isProduction, footerLinksVisible: c.config.site.legalPagesApproved };
}
