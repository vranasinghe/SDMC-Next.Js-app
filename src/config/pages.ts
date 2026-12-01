import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { toRoute } from '../lib/routing/legacy.ts';
import { ContentValidationError, SDMC_ROOT } from './load.ts';
import { interpolate } from './repositories.ts';
import type { Content, PhotoRef, PublishedArticle, Service } from './repositories.ts';
import { photoRef } from './repositories.ts';

// Page-level metadata (title, heading, breadcrumb, active nav item, page class, robots …) is
// read from the static site's page front-matter (`<!--@page {…}-->` in sdmc/src/pages/*.html),
// so it has one source, like the content. Same allow-list of keys as build.mjs ALLOWED_META.

const PAGES_DIR = path.join(SDMC_ROOT, 'src', 'pages');

const crumb = z.tuple([z.string().min(1), z.string().nullable()]);
const frontMatterSchema = z.strictObject({
  title: z.string().optional(),
  fullTitle: z.string().optional(),
  description: z.string().optional(),
  layout: z.literal('base').optional(),
  nav: z.string().optional(),
  breadcrumb: z.array(crumb).optional(),
  sitemap: z.boolean().optional(),
  bodyClass: z.string().optional(),
  robots: z.string().optional(),
  heading: z.string().optional(),
  ogImage: z.string().optional(),
  absoluteRoot: z.boolean().optional(),
  draftOnly: z.boolean().optional(),
  preloadImage: z.string().optional(),
});
export type FrontMatter = z.infer<typeof frontMatterSchema>;

/** Legacy page name (`about.html`, `services/tax-advisory.html`). */
export type PageKey = string;

export interface Crumb {
  readonly label: string;
  /** Next.js route, or null for the current page (rendered as aria-current). */
  readonly href: string | null;
}

export interface PageMeta {
  readonly key: PageKey;
  readonly route: string;
  readonly title: string;
  readonly heading: string;
  readonly description: string;
  readonly nav: string | null;
  readonly pageClass: string;
  readonly breadcrumb: readonly Crumb[];
  /** Inner-page banner photograph (about, services, contact, knowledge centre). */
  readonly bannerPhoto: PhotoRef | null;
  readonly robots: string | null;
  readonly sitemap: boolean;
  readonly draftOnly: boolean;
  readonly preloadImage: string | null;
  /** Front-matter `ogImage` (asset path), or null for the site default (seo.json). */
  readonly ogImage: string | null;
  /** Service pages only: the facts build.mjs jsonLd() puts in the `Service` node. */
  readonly service: { readonly name: string; readonly serviceType: string; readonly description: string } | null;
}

/** build.mjs pageContext() bannerId map. */
const BANNER_PAGES: Readonly<Record<string, string>> = { 'about.html': 'about', 'services.html': 'services', 'contact.html': 'contact', 'knowledge-centre.html': 'knowledge-centre' };

export function readFrontMatter(file: string): FrontMatter {
  const src = fs.readFileSync(/* turbopackIgnore: true */ path.join(PAGES_DIR, file), 'utf8');
  const m = src.match(/^\s*<!--@page\s*([\s\S]*?)-->/);
  if (!m) return {};
  let json: unknown;
  try {
    json = JSON.parse(m[1] ?? '');
  } catch (e) {
    throw new ContentValidationError([`pages/${file}: invalid front-matter JSON — ${(e as Error).message}`]);
  }
  const r = frontMatterSchema.safeParse(json);
  if (!r.success) throw new ContentValidationError(r.error.issues.map((i) => `pages/${file}: front-matter ${i.path.join('.')}: ${i.message}`));
  return r.data;
}

/** Same resolution as build.mjs pageContext()/renderPage() for one page. */
export function resolvePage(c: Content, key: PageKey, fm: FrontMatter, service: PageMeta['service'] = null): PageMeta {
  const seo = c.config.seo;
  const text = (v: string | undefined) => (v && v.includes('{{') ? interpolate(v, c.config, `pages/${key}`) : v);
  const title = text(fm.fullTitle) ?? (fm.title ? text(fm.title) + seo.titleSuffix : seo.homeTitle);
  const bannerId = BANNER_PAGES[key];
  return {
    key,
    route: toRoute(key),
    title,
    heading: text(fm.heading) ?? text(fm.title) ?? c.config.site.name,
    description: text(fm.description) ?? seo.defaultDescription,
    nav: fm.nav ?? null,
    pageClass: fm.bodyClass ?? '',
    breadcrumb: (fm.breadcrumb ?? []).map(([label, href]) => ({ label, href: href === null ? null : toRoute(href) })),
    bannerPhoto: bannerId ? photoRef(c.config, `banner-${bannerId}`, '100vw') : null,
    robots: fm.robots ?? null,
    sitemap: fm.sitemap !== false && !fm.draftOnly && key !== '404.html',
    draftOnly: fm.draftOnly === true,
    preloadImage: fm.preloadImage ?? null,
    ogImage: fm.ogImage ?? null,
    service,
  };
}

/** build.mjs main(): service pages use _service.html front-matter plus per-service overrides. */
export function resolveServicePage(c: Content, service: Service): PageMeta {
  const category = c.categories.find((x) => x.id === service.categoryId);
  return resolvePage(c, `services/${service.slug}.html`, {
    ...readFrontMatter('_service.html'),
    title: service.seoTitle,
    description: service.seoDescription,
    heading: service.title,
    breadcrumb: [['Home', 'index.html'], ['Our Services', 'services.html'], [category?.title ?? '', `services.html#${service.categoryId}`], [service.title, null]],
  }, { name: service.title, serviceType: category?.title ?? '', description: service.seoDescription });
}

/** build.mjs main(): article pages use _article.html front-matter plus per-article overrides; fixtures are noindex and never in the sitemap. */
export function resolveArticlePage(c: Content, article: PublishedArticle): PageMeta {
  return resolvePage(c, `articles/${article.slug}.html`, {
    ...readFrontMatter('_article.html'),
    title: article.title,
    description: article.excerpt,
    heading: article.title,
    breadcrumb: [['Home', 'index.html'], ['Knowledge Centre', 'knowledge-centre.html'], [article.title, null]],
    ...(article.isFixture ? { robots: 'noindex,nofollow', sitemap: false } : {}),
  });
}

/** Every page the static site builds for this environment (21 in staging, 19 in production, 0 articles today). */
export function allPages(c: Content): PageMeta[] {
  const files = fs.readdirSync(/* turbopackIgnore: true */ PAGES_DIR).filter((f) => f.endsWith('.html') && !f.startsWith('_')).sort();
  const pages: PageMeta[] = [];
  for (const file of files) {
    const fm = readFrontMatter(file);
    if (fm.draftOnly && c.env.isProduction) continue;
    pages.push(resolvePage(c, file, fm));
  }
  for (const s of c.services) pages.push(resolveServicePage(c, s));
  for (const a of c.articles) pages.push(resolveArticlePage(c, a));
  return pages;
}

export function getPage(c: Content, key: PageKey): PageMeta | undefined {
  return allPages(c).find((p) => p.key === key);
}
