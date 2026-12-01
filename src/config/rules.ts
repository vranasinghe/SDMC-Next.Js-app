import { knownLegacyPages, isExternalHref, legacyPagePath } from '../lib/routing/legacy.ts';
import type { SdmcConfig } from './schemas/index.ts';

// Cross-file content rules.
//
// Part A ports every rule of sdmc/build/build.mjs → validateConfig() with the same message text,
// so both builds reject the same content (verified by tests/integration/parity.test.ts).
// Part B adds checks the static build performed later (while rendering or in checkDist) or not
// at all; these are listed in docs/nextjs/M1_REPORT.md §4.

export interface RuleResult {
  errors: string[];
  warnings: string[];
}

/** Same list and order as build.mjs BANNED. */
export const BANNED: readonly RegExp[] = [
  /formspree/i, /myyleorq/i, /dreamitsolution/i, /example\s?@/i, /123-456/, /\(\+001\)/,
  /\+98 376/, /09837393403/, /lorem ipsum/i, /melborne/i,
];

const DETAIL_KEYS = ['seoTitle', 'seoDescription', 'intro', 'audience', 'scope', 'benefits', 'faqs'] as const;
const ARTICLE_KEYS = ['slug', 'title', 'category', 'excerpt', 'date', 'reviewedDate', 'body'] as const;

/** Photography ids the templates look up implicitly (build.mjs derive()/pageContext()). Missing ones fall back to placeholders. */
export const CATEGORY_PHOTO_IDS: Readonly<Record<string, string>> = {
  tax: 'tax-compliance', accounting: 'accounting-auditing', corporate: 'corporate-payroll',
  consulting: 'business-financial', erp: 'erp-project', training: 'training-development',
};
export const SLOT_PHOTO_IDS = {
  hero: 'hero-business-consultation', about: 'about-consulting', why: 'why-choose-sdmc', process: 'consultation-process',
  industries: 'industries-businesses', faq: 'faq-consultant', cta: 'consultation-cta-background',
} as const;
export const BANNER_PHOTO_PAGES = ['about', 'services', 'contact', 'knowledge-centre'] as const;

export function checkRules(cfg: SdmcConfig, rawJson: string): RuleResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  // ---- Part A: build.mjs validateConfig(), rule for rule -------------------------------------
  const { categories, services, excluded } = cfg.services;
  if (categories.length !== 6) errors.push(`services.json: expected 6 categories, found ${categories.length}`);
  if (services.length !== 11) errors.push(`services.json: expected 11 services, found ${services.length}`);
  const catIds = new Set(categories.map((c) => c.id));
  const slugs = new Set<string>();
  for (const s of services) {
    if (!catIds.has(s.categoryId)) errors.push(`services.json: ${s.slug} has unknown category ${s.categoryId}`);
    if (slugs.has(s.slug)) errors.push(`services.json: duplicate slug ${s.slug}`);
    if (!/^[a-z0-9-]+$/.test(s.slug)) errors.push(`services.json: bad slug ${s.slug}`);
    slugs.add(s.slug);
  }
  const details = cfg['service-details'].details;
  for (const s of services) {
    const d = details[s.slug];
    if (!d) { errors.push(`service-details.json: no content for ${s.slug}`); continue; }
    for (const k of DETAIL_KEYS) {
      const v = d[k];
      if (!v || (Array.isArray(v) && v.length === 0)) errors.push(`service-details.json: ${s.slug} is missing "${k}"`);
    }
    if (d.scope && d.scope.length !== 4) errors.push(`service-details.json: ${s.slug} needs exactly 4 scope items (2x2 layout)`);
    if (d.seoDescription && (d.seoDescription.length < 70 || d.seoDescription.length > 170)) {
      warnings.push(`service-details.json: ${s.slug} seoDescription is ${d.seoDescription.length} chars (aim 70–160)`);
    }
  }
  for (const key of Object.keys(details)) if (!services.some((s) => s.slug === key)) errors.push(`service-details.json: unknown slug ${key}`);
  const descs = services.map((s) => details[s.slug]?.seoDescription).filter(Boolean);
  if (new Set(descs).size !== descs.length) errors.push('service-details.json: duplicate SEO descriptions');
  for (const c of categories) if (!services.some((s) => s.categoryId === c.id)) errors.push(`services.json: category ${c.id} has no services`);
  for (const x of excluded ?? []) if (services.some((s) => s.title === x.title)) errors.push(`services.json: excluded service "${x.title}" is present`);
  errors.push(...articleRules(cfg.articles.articles, cfg.articles.categories));
  const endpoint = cfg.forms.consultation.endpoint;
  if (endpoint !== null && !/^\/api\//.test(endpoint)) errors.push(`forms.json: endpoint must be null or an approved same-origin /api/ path, got ${endpoint}`);
  const denied = cfg.forms.consultation.deniedFieldNames;
  if (!Array.isArray(denied) || denied.length === 0) errors.push('forms.json: deniedFieldNames must be a non-empty list');
  if (cfg.contact.openingHours) warnings.push('contact.json: openingHours is set — make sure it is client-verified');
  if (cfg.contact.futureEmail.enabled) warnings.push('contact.json: futureEmail is enabled — make sure info@sdmc.lk is verified');
  for (const re of BANNED) if (re.test(rawJson)) errors.push(`config contains banned demo/unsafe text matching ${re}`);

  // ---- Part B: checks the static build made later (render time / checkDist) or not at all -----
  // Privacy (M7): the Next.js consultation form implements NO submission path. A configured
  // endpoint would otherwise be silently ignored, so it is rejected until a backend milestone exists.
  if (endpoint !== null) errors.push('forms.json: an endpoint is configured, but the Next.js app has no submission path (M7 privacy rule) — keep endpoint null until a backend milestone is approved');
  // Industry → service references (build.mjs derive() throws a TemplateError on the first one).
  for (const i of cfg.industries.industries) {
    for (const ref of i.serviceSlugs) if (!slugs.has(ref)) errors.push(`industries.json: unknown service "${ref}" for ${i.id}`);
  }
  // Every internal link in content must point at a page the site generates (checkDist: broken links).
  const known = knownLegacyPages([...slugs], cfg.articles.articles.map((a) => a.slug ?? ''));
  for (const [where, value] of collectHrefs(cfg)) {
    if (isExternalHref(value) || value.startsWith('#')) continue;
    const page = legacyPagePath(value);
    if (!known.has(page)) errors.push(`${where}: link "${value}" points to a page the site does not generate`);
    const fragment = value.split('#')[1];
    if (page === 'services.html' && fragment !== undefined && !catIds.has(fragment)) {
      errors.push(`${where}: link "${value}" names an unknown service category`);
    }
  }
  // Explicit photography references must exist; implicit slots may fall back (warning only).
  const photos = cfg.photography?.assets ?? {};
  for (const [id, p] of Object.entries(photos)) if (p.id !== id) errors.push(`photography.json: asset key "${id}" does not match its id "${p.id}"`);
  for (const [n, item] of cfg.home.expertise.entries()) {
    if (!photos[item.photoId]) errors.push(`home.json: expertise[${n}].photoId "${item.photoId}" is not in photography.json`);
  }
  if (cfg.photography) {
    const implicit = [
      ...services.map((s) => `service-${s.slug}`),
      ...categories.map((c) => `category-${CATEGORY_PHOTO_IDS[c.id] ?? c.id}`),
      ...Object.values(SLOT_PHOTO_IDS),
      ...BANNER_PHOTO_PAGES.map((p) => `banner-${p}`),
    ];
    for (const id of implicit) if (!photos[id]) warnings.push(`photography.json: no photograph "${id}" (the page falls back to its placeholder image)`);
  }
  // Unique ids where the templates use them as DOM ids / anchors.
  for (const [name, ids] of [
    ['services.json categories', categories.map((c) => c.id)],
    ['industries.json', cfg.industries.industries.map((i) => i.id)],
    ['faqs.json', cfg.faqs.faqs.map((f) => f.id)],
    ['navigation.json main', cfg.navigation.main.map((n) => n.id)],
  ] as const) {
    const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
    if (dup.length) errors.push(`${name}: duplicate id(s) ${[...new Set(dup)].join(', ')}`);
  }

  return { errors, warnings };
}

/** build.mjs article rules; reused for fixture articles. */
export function articleRules(articles: SdmcConfig['articles']['articles'], categories: readonly string[]): string[] {
  const errors: string[] = [];
  const cats = new Set(categories);
  for (const a of articles) {
    for (const k of ARTICLE_KEYS) if (!a[k]) errors.push(`articles.json: article "${a.slug || a.title}" is missing "${k}"`);
    if (a.category && !cats.has(a.category)) errors.push(`articles.json: unknown category "${a.category}"`);
    if (a.approved !== true) errors.push(`articles.json: article "${a.slug}" is not marked approved:true — unapproved articles must not be published`);
    for (const r of a.references ?? []) if (!/^https:\/\//.test(r.url)) errors.push(`articles.json: reference for "${a.slug}" must be an https URL`);
  }
  const seen = new Set<string>();
  for (const a of articles) {
    if (!a.slug) continue;
    if (!/^[a-z0-9-]+$/.test(a.slug)) errors.push(`articles.json: bad slug ${a.slug}`);
    if (seen.has(a.slug)) errors.push(`articles.json: duplicate slug ${a.slug}`);
    seen.add(a.slug);
  }
  return errors;
}

function collectHrefs(cfg: SdmcConfig): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  const visit = (v: unknown, where: string): void => {
    if (Array.isArray(v)) v.forEach((x, i) => visit(x, `${where}[${i}]`));
    else if (v && typeof v === 'object') {
      for (const [k, x] of Object.entries(v)) {
        if (k === 'href' && typeof x === 'string') out.push([where, x]);
        else visit(x, `${where}.${k}`);
      }
    }
  };
  for (const [name, value] of Object.entries(cfg)) visit(value, `${name}.json`);
  return out;
}
