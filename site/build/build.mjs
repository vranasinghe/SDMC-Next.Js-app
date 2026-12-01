#!/usr/bin/env node
// SDMC static site build — uses only Node.js built-in modules.
//
//   node build/build.mjs                 → staging build (noindex, Disallow: /)
//   node build/build.mjs --env=production → production build (canonical + sitemap, strict checks)
//
// Output: sdmc/dist/ (deleted and regenerated every run). Exit code 1 on any error.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createEngine, splitFrontMatter, TemplateError } from './template.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'src');
const DIST = path.join(ROOT, 'dist');
const argEnv = process.argv.find((a) => a.startsWith('--env='));
const ENV = (argEnv ? argEnv.split('=')[1] : process.env.SDMC_ENV) || 'staging';
if (!['staging', 'production'].includes(ENV)) fail(`Unknown env "${ENV}"`);
const PROD = ENV === 'production';
// Test fixtures (e.g. sample articles to exercise the article template). Staging only.
const FIXTURES = process.argv.includes('--fixtures') || process.env.SDMC_FIXTURES === '1';
if (FIXTURES && PROD) { console.error('\n✖ --fixtures is not allowed in production builds'); process.exit(1); }

const errors = [];
const warnings = [];
const log = (...a) => console.log(...a);
function fail(msg) { console.error(`\n✖ ${msg}`); process.exit(1); }

// ---------------------------------------------------------------- helpers
const read = (p) => fs.readFileSync(p, 'utf8');
const toPosix = (p) => p.split(path.sep).join('/');
function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
}
function writeFile(rel, content) {
  const out = path.join(DIST, rel);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, content);
}
function copyFile(from, toRel) {
  const out = path.join(DIST, toRel);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.copyFileSync(from, out);
}

// ---------------------------------------------------------------- config
function loadConfig() {
  const cfg = {};
  for (const f of fs.readdirSync(path.join(SRC, 'config'))) {
    if (!f.endsWith('.json')) continue;
    try {
      cfg[f.replace(/\.json$/, '')] = JSON.parse(read(path.join(SRC, 'config', f)));
    } catch (e) {
      errors.push(`config/${f}: invalid JSON — ${e.message}`);
    }
  }
  return cfg;
}

const BANNED = [
  /formspree/i, /myyleorq/i, /dreamitsolution/i, /example\s?@/i, /123-456/, /\(\+001\)/,
  /\+98 376/, /09837393403/, /lorem ipsum/i, /melborne/i,
];

function validateConfig(cfg) {
  const need = ['site', 'contact', 'brand', 'navigation', 'services', 'service-details', 'consultants', 'faqs', 'industries', 'articles', 'seo', 'forms', 'home', 'about', 'legal'];
  for (const n of need) if (!cfg[n]) errors.push(`config/${n}.json is missing`);
  if (errors.length) return;
  const { categories, services, excluded } = cfg.services;
  if (categories.length !== 6) errors.push(`services.json: expected 6 categories, found ${categories.length}`);
  if (services.length !== 11) errors.push(`services.json: expected 11 services, found ${services.length}`);
  const catIds = new Set(categories.map((c) => c.id));
  const slugs = new Set();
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
    for (const k of ['seoTitle', 'seoDescription', 'intro', 'audience', 'scope', 'benefits', 'faqs']) {
      if (!d[k] || (Array.isArray(d[k]) && d[k].length === 0)) errors.push(`service-details.json: ${s.slug} is missing "${k}"`);
    }
    if (d.scope && d.scope.length !== 4) errors.push(`service-details.json: ${s.slug} needs exactly 4 scope items (2x2 layout)`);
    if (d.seoDescription && (d.seoDescription.length < 70 || d.seoDescription.length > 170)) warnings.push(`service-details.json: ${s.slug} seoDescription is ${d.seoDescription.length} chars (aim 70–160)`);
  }
  for (const slug of Object.keys(details)) if (!services.some((s) => s.slug === slug)) errors.push(`service-details.json: unknown slug ${slug}`);
  const descs = services.map((s) => details[s.slug] && details[s.slug].seoDescription).filter(Boolean);
  if (new Set(descs).size !== descs.length) errors.push('service-details.json: duplicate SEO descriptions');
  for (const c of categories) if (!services.some((s) => s.categoryId === c.id)) errors.push(`services.json: category ${c.id} has no services`);
  for (const x of excluded || []) if (services.some((s) => s.title === x.title)) errors.push(`services.json: excluded service "${x.title}" is present`);
  const cats = new Set(cfg.articles.categories);
  for (const a of cfg.articles.articles) {
    for (const k of ['slug', 'title', 'category', 'excerpt', 'date', 'reviewedDate', 'body']) if (!a[k]) errors.push(`articles.json: article "${a.slug || a.title}" is missing "${k}"`);
    if (a.category && !cats.has(a.category)) errors.push(`articles.json: unknown category "${a.category}"`);
    if (a.approved !== true) errors.push(`articles.json: article "${a.slug}" is not marked approved:true — unapproved articles must not be published`);
    for (const r of a.references || []) if (!/^https:\/\//.test(r.url)) errors.push(`articles.json: reference for "${a.slug}" must be an https URL`);
  }
  const endpoint = cfg.forms.consultation.endpoint;
  if (endpoint !== null && !/^\/api\//.test(endpoint)) errors.push(`forms.json: endpoint must be null or an approved same-origin /api/ path, got ${endpoint}`);
  const denied = cfg.forms.consultation.deniedFieldNames;
  if (!Array.isArray(denied) || denied.length === 0) errors.push('forms.json: deniedFieldNames must be a non-empty list');
  if (cfg.contact.openingHours) warnings.push('contact.json: openingHours is set — make sure it is client-verified');
  if (cfg.contact.futureEmail.enabled) warnings.push('contact.json: futureEmail is enabled — make sure info@sdmc.lk is verified');
  const all = JSON.stringify(cfg);
  for (const re of BANNED) if (re.test(all)) errors.push(`config contains banned demo/unsafe text matching ${re}`);
}

// ---------------------------------------------------------------- derived data
function derive(cfg) {
  const photo = (id, sizes) => {
    const p = cfg.photography?.assets[id];
    return p ? [{ ...p, sizes: sizes || p.sizes }] : [];
  };
  const categoryPhotoIds = { tax: 'tax-compliance', accounting: 'accounting-auditing', corporate: 'corporate-payroll', consulting: 'business-financial', erp: 'erp-project', training: 'training-development' };
  const services = cfg.services.services.map((s) => ({ ...s, href: `services/${s.slug}.html`, photo: photo(`service-${s.slug}`, '(min-width: 1200px) 736px, (min-width: 992px) 62vw, 100vw') }));
  const categories = [...cfg.services.categories]
    .sort((a, b) => a.order - b.order)
    .map((c) => {
      const list = services.filter((s) => s.categoryId === c.id);
      return { ...c, photo: photo(`category-${categoryPhotoIds[c.id]}`, '(min-width: 1200px) 360px, (min-width: 768px) 45vw, 100vw'), href: `services.html#${c.id}`, services: list, countLabel: `${list.length} ${list.length === 1 ? 'service' : 'services'}` };
    });
  for (const s of services) {
    s.category = categories.find((c) => c.id === s.categoryId);
    Object.assign(s, cfg['service-details'].details[s.slug] || {});
    s.faqItems = (s.faqs || []).map((f, i) => ({ id: `${s.slug}-${i + 1}`, question: f.q, answer: f.a }));
  }
  for (const s of services) {
    // related: other services in the same category first, then the next categories' first services; max 3
    const same = services.filter((o) => o.categoryId === s.categoryId && o.slug !== s.slug);
    const others = categories.filter((c) => c.id !== s.categoryId).map((c) => c.services[0]);
    const start = categories.findIndex((c) => c.id === s.categoryId);
    const rotated = others.slice(start % others.length).concat(others.slice(0, start % others.length));
    s.related = [...same, ...rotated].slice(0, 3).map((o) => ({ title: o.title, summary: o.summary, href: o.href, icon: o.category.icon, categoryTitle: o.category.title }));
  }
  return {
    ...cfg,
    photoSlots: {
      hero: photo('hero-business-consultation'),
      about: photo('about-consulting'),
      why: photo('why-choose-sdmc'),
      process: photo('consultation-process'),
      industries: photo('industries-businesses'),
      faq: photo('faq-consultant'),
      cta: photo('consultation-cta-background'),
    },
    expertiseCards: cfg.home.expertise.map((item) => ({ ...item, photo: photo(item.photoId, '(min-width: 1200px) 350px, (min-width: 768px) 45vw, 100vw') })),
    year: new Date().getFullYear(),
    env: ENV,
    isProduction: PROD,
    allServices: services,
    serviceCategories: categories,
    consultantList: cfg.consultants.consultants,
    industryList: cfg.industries.industries.map((i) => ({
      ...i,
      relatedServices: (i.serviceSlugs || []).map((slug) => {
        const sv = services.find((x) => x.slug === slug);
        if (!sv) throw new TemplateError(`industries.json: unknown service "${slug}" for ${i.id}`);
        return { title: sv.title, href: sv.href };
      }),
    })),
    articleList: deriveArticles(cfg),
  };
}

function fmtDate(iso) {
  if (!iso) return null;
  const d = new Date(`${iso}T00:00:00Z`);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

function deriveArticles(cfg) {
  let list = [...cfg.articles.articles];
  if (FIXTURES) {
    const fx = path.join(ROOT, 'tests', 'fixtures', 'articles.json');
    if (fs.existsSync(fx)) list = list.concat(JSON.parse(read(fx)).articles.map((a) => ({ ...a, isFixture: true })));
  }
  list = list
    .map((a) => ({
      ...a,
      href: `articles/${a.slug}.html`,
      dateDisplay: fmtDate(a.date),
      reviewedDisplay: fmtDate(a.reviewedDate),
      categorySlug: a.category.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
      hasReferences: Array.isArray(a.references) && a.references.length > 0,
    }))
    .sort((a, b) => (a.date < b.date ? 1 : -1));
  for (const a of list) {
    a.related = list.filter((o) => o.slug !== a.slug && o.category === a.category).slice(0, 3)
      .concat(list.filter((o) => o.slug !== a.slug && o.category !== a.category)).slice(0, 3)
      .map((o) => ({ title: o.title, href: o.href, category: o.category, dateDisplay: o.dateDisplay, date: o.date }));
  }
  return list;
}

function tokensCss(brand) {
  const lines = ['/* GENERATED from src/config/brand.json by build/build.mjs — do not edit. */', ':root {'];
  for (const [k, v] of Object.entries(brand.colors)) lines.push(`  --sdmc-${k}: ${v};`);
  for (const [k, v] of Object.entries(brand.roles)) lines.push(`  --sdmc-${k}: ${v};`);
  lines.push(`  --sdmc-font-heading: ${brand.fonts.heading};`);
  lines.push(`  --sdmc-font-body: ${brand.fonts.body};`);
  lines.push('}', '');
  return lines.join('\n');
}

// ---------------------------------------------------------------- rendering
const partialCache = new Map();
const engine = createEngine({
  loadPartial(name) {
    if (!/^[a-z0-9/-]+$/.test(name)) throw new TemplateError(`bad partial name ${name}`);
    if (!partialCache.has(name)) {
      const p = path.join(SRC, 'partials', `${name}.html`);
      if (!fs.existsSync(p)) throw new TemplateError(`partial not found: ${name}`);
      partialCache.set(name, read(p));
    }
    return partialCache.get(name);
  },
});

const ALLOWED_META = new Set(['title', 'fullTitle', 'description', 'layout', 'nav', 'breadcrumb', 'sitemap', 'bodyClass', 'robots', 'heading', 'ogImage', 'absoluteRoot', 'draftOnly', 'preloadImage']);

function pageContext(data, meta, outRel) {
  const depth = outRel.split('/').length - 1;
  // 404 is served at arbitrary URLs, so it uses root-absolute paths.
  const root = meta.absoluteRoot ? '/' : (depth === 0 ? '' : '../'.repeat(depth));
  const urlPath = outRel === 'index.html' ? '/' : `/${outRel}`;
  const title = meta.fullTitle || (meta.title ? meta.title + data.seo.titleSuffix : data.seo.homeTitle);
  const nav = data.navigation.main.map((item) => {
    const children = item.dropdown ? data[item.dropdown].map((c) => ({ label: c.title, href: c.href })) : [];
    return { ...item, children, hasChildren: children.length > 0, active: meta.nav === item.id };
  });
  const breadcrumb = (meta.breadcrumb || []).map(([label, href], i, arr) => ({
    label, href, isLast: i === arr.length - 1, position: i + 1,
  }));
  const bannerId = { 'about.html': 'about', 'services.html': 'services', 'contact.html': 'contact', 'knowledge-centre.html': 'knowledge-centre' }[outRel];
  const banner = bannerId && data.photography?.assets[`banner-${bannerId}`];
  return {
    ...data,
    root,
    nav,
    ctaActive: meta.nav === data.navigation.cta.id,
    page: {
      ...meta,
      title,
      heading: meta.heading || meta.title || data.site.name,
      description: meta.description || data.seo.defaultDescription,
      path: outRel,
      canonical: data.site.domain + urlPath,
      ogImageUrl: `${data.site.domain}/${meta.ogImage || data.seo.ogImage}`,
      robots: PROD && !meta.draftOnly ? (meta.robots || 'index,follow') : 'noindex,nofollow',
      bodyClass: meta.bodyClass || '',
      breadcrumb,
      hasBreadcrumb: breadcrumb.length > 0,
      photoBanner: banner ? [{ ...banner, sizes: '100vw' }] : [],
    },
  };
}

const unescapeHtml = (v) => v.replace(/&(amp|lt|gt|quot|#39);/g, (m, e) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[e]);

function renderPage(srcName, src, data, outRel, extra = {}, metaOverride = {}) {
  const parsed = splitFrontMatter(src, srcName);
  const meta = { ...parsed.meta, ...metaOverride };
  // front-matter text may reference config, e.g. "{{ contact.telephone.display }}"
  for (const k of ['title', 'fullTitle', 'description', 'heading']) {
    if (typeof meta[k] === 'string' && meta[k].includes('{{')) meta[k] = unescapeHtml(engine.render(meta[k], data, `${srcName}:${k}`));  // plain text: escaped again where printed
  }
  const body = parsed.body;
  for (const k of Object.keys(meta)) if (!ALLOWED_META.has(k)) throw new TemplateError(`${srcName}: unknown front-matter key "${k}"`);
  const ctx = { ...pageContext(data, meta, outRel), ...extra };
  ctx.jsonLd = jsonLd(data, ctx, extra.service);
  const content = engine.render(body, ctx, srcName);
  const layoutName = meta.layout || 'base';
  const layoutPath = path.join(SRC, 'layouts', `${layoutName}.html`);
  if (!fs.existsSync(layoutPath)) throw new TemplateError(`${srcName}: layout "${layoutName}" not found`);
  return engine.render(read(layoutPath), { ...ctx, content }, `layout:${layoutName}`);
}

// ---------------------------------------------------------------- structured data
// Facts only (from config). No ratings/reviews. `<` escaped so JSON can never close the script tag.
function jsonLd(data, ctx, service) {
  const org = {
    '@type': 'ProfessionalService',
    '@id': `${data.site.domain}/#organization`,
    name: data.site.name,
    alternateName: data.site.shortName,
    url: `${data.site.domain}/`,
    description: data.site.positioning,
    telephone: data.contact.telephone.href.replace('tel:', ''),
    email: data.contact.email.display,
    image: `${data.site.domain}/${data.seo.ogImage}`,
    address: {
      '@type': 'PostalAddress',
      streetAddress: data.contact.address.streetAddress,
      addressLocality: data.contact.address.locality,
      addressRegion: data.contact.address.region,
      addressCountry: data.contact.address.country,
    },
    areaServed: { '@type': 'Country', name: data.site.country },
  };
  const graph = [];
  if (ctx.page.path === 'index.html') graph.push(org);
  if (ctx.page.breadcrumb.length) {
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: ctx.page.breadcrumb.map((b) => ({
        '@type': 'ListItem',
        position: b.position,
        name: b.label,
        ...(b.href ? { item: `${data.site.domain}/${b.href === 'index.html' ? '' : b.href}` } : { item: ctx.page.canonical }),
      })),
    });
  }
  if (service) {
    graph.push({
      '@type': 'Service',
      name: service.title,
      serviceType: service.category.title,
      description: service.seoDescription,
      url: ctx.page.canonical,
      areaServed: { '@type': 'Country', name: data.site.country },
      provider: { '@id': `${data.site.domain}/#organization`, '@type': 'ProfessionalService', name: data.site.name },
    });
  }
  if (!graph.length) return null;
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c');
}

// ---------------------------------------------------------------- checks
function stripToText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ');
}

function checkDist(plannedPages) {
  const files = walk(DIST);
  const htmlFiles = files.filter((f) => f.endsWith('.html'));
  const textFiles = files.filter((f) => /\.(html|css|js|json|xml|txt|svg)$/.test(f));
  const pendingTargets = new Map();
  const missingCss = new Set();

  // Template scripts/plugins removed from SDMC must never reappear in the deployable output.
  const FORBIDDEN_FILES = /(venobox|ajax-mail|owl\.carousel|meanmenu|modernizr|magnific|isotope|imagesloaded|counterup|waypoints|barfiller|animated-text|particls|jquery\.nav|jquery\.scrollUp|theme\.js$|jquery-\d)/i;
  for (const f of files) {
    const rel = toPosix(path.relative(DIST, f));
    if (FORBIDDEN_FILES.test(path.basename(f))) errors.push(`${rel}: removed template script/plugin must not be deployed`);
  }
  for (const f of htmlFiles) {
    for (const m of read(f).matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)) {
      if (FORBIDDEN_FILES.test(m[1])) errors.push(`${toPosix(path.relative(DIST, f))}: references removed template script ${m[1]}`);
    }
  }

  for (const f of textFiles) {
    const rel = toPosix(path.relative(DIST, f));
    const s = read(f);
    for (const re of BANNED) if (re.test(s)) errors.push(`${rel}: contains banned text matching ${re}`);
  }

  for (const f of htmlFiles) {
    const rel = toPosix(path.relative(DIST, f));
    const html = read(f);
    const text = stripToText(html);
    if (/\bconsen\b/i.test(text)) errors.push(`${rel}: visible text mentions "Consen"`);
    const attrText = [...html.matchAll(/\b(?:alt|title|aria-label|content)="([^"]*)"/gi)].map((m) => m[1]).join(' ');
    if (/\bconsen\b/i.test(attrText)) errors.push(`${rel}: an alt/title/aria-label/meta mentions "Consen"`);
    const h1 = (html.match(/<h1[\s>]/gi) || []).length;
    if (h1 !== 1) errors.push(`${rel}: expected exactly one <h1>, found ${h1}`);
    if (!/<html[^>]+lang="/.test(html)) errors.push(`${rel}: <html> has no lang`);
    if (!/<title>[^<]+<\/title>/.test(html)) errors.push(`${rel}: missing <title>`);
    if (!/<meta name="description" content="[^"]+"/.test(html)) errors.push(`${rel}: missing meta description`);
    if (/<form[^>]+action="https?:/i.test(html)) errors.push(`${rel}: a form posts to an external URL`);
    for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      try { JSON.parse(m[1]); } catch (e) { errors.push(`${rel}: invalid JSON-LD (${e.message})`); }
      if (/aggregateRating|"review"/i.test(m[1])) errors.push(`${rel}: JSON-LD must not contain ratings/reviews`);
    }
    const imgsNoAlt = [...html.matchAll(/<img\b(?![^>]*\balt=)[^>]*>/gi)].length;
    if (imgsNoAlt) errors.push(`${rel}: ${imgsNoAlt} <img> without alt attribute`);

    for (const m of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
      const ref = m[1];
      if (/^(https?:|mailto:|tel:|data:|#|\/\/)/.test(ref)) continue;
      const clean = ref.split('#')[0].split('?')[0];
      if (!clean) continue;
      const target = clean.startsWith('/') ? path.join(DIST, clean) : path.resolve(path.dirname(f), clean);
      if (!target.startsWith(DIST)) { errors.push(`${rel}: link escapes site root: ${ref}`); continue; }
      if (fs.existsSync(target)) continue;
      const targetRel = toPosix(path.relative(DIST, target));
      if (plannedPages.has(targetRel)) {
        pendingTargets.set(targetRel, (pendingTargets.get(targetRel) || 0) + 1);
      } else {
        errors.push(`${rel}: broken link/asset ${ref}`);
      }
    }
  }

  // self-hosting: no third-party stylesheets, scripts, fonts or CSS url()s (canonical/OG links to sdmc.lk are fine)
  for (const f of htmlFiles) {
    const rel = toPosix(path.relative(DIST, f));
    for (const m of read(f).matchAll(/<(link|script)\b[^>]*\b(href|src)="(https?:\/\/[^"]+)"/g)) {
      if (/rel="canonical"/.test(m[0]) || /^https:\/\/sdmc\.lk\//.test(m[3])) continue;
      errors.push(`${rel}: third-party ${m[1]} ${m[3]} (assets must be self-hosted)`);
    }
  }
  for (const f of files.filter((x) => x.endsWith('.css'))) {
    for (const m of read(f).matchAll(/url\(\s*["']?(https?:\/\/[^"')]+)/g)) errors.push(`${toPosix(path.relative(DIST, f))}: third-party url() ${m[1]}`);
  }

  // every WOW.js effect used must exist in the animate subset
  const animCss = path.join(DIST, 'assets/css/animate-subset.css');
  if (fs.existsSync(animCss)) {
    const have = read(animCss);
    for (const f of htmlFiles) {
      for (const m of read(f).matchAll(/class="[^"]*\bwow\s+([a-zA-Z]+)/g)) {
        if (!have.includes(`.${m[1]} {`)) errors.push(`${toPosix(path.relative(DIST, f))}: WOW effect "${m[1]}" is not in animate-subset.css (run tools/subset-animate.mjs ${m[1]} …)`);
      }
    }
  }

  // every Bootstrap Icons class used in HTML must exist in the shipped icon font
  const iconCss = path.join(DIST, 'assets/css/bootstrap-icons-subset.css');
  if (fs.existsSync(iconCss)) {
    const known = new Set([...read(iconCss).matchAll(/\.bi-([a-z0-9-]+)::before/g)].map((m) => m[1]));
    for (const f of htmlFiles) {
      const rel = toPosix(path.relative(DIST, f));
      const used = new Set([...read(f).matchAll(/(?<![\w-])bi-([a-z0-9-]+)/g)].map((m) => m[1]));
      for (const name of used) if (!known.has(name)) errors.push(`${rel}: icon "bi-${name}" is not in the icon subset — run: python -I tools/subset-icons.py`);
    }
  }

  for (const f of files.filter((x) => x.endsWith('.css'))) {
    const rel = toPosix(path.relative(DIST, f));
    for (const m of read(f).matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) {
      const ref = m[1];
      if (/^(data:|https?:|#)/.test(ref)) continue;
      const target = path.resolve(path.dirname(f), ref.split('?')[0].split('#')[0]);
      if (!fs.existsSync(target)) missingCss.add(`${rel} → ${ref}`);
    }
  }

  if (pendingTargets.size) {
    const msg = `${pendingTargets.size} linked page(s) not built yet (planned): ${[...pendingTargets.keys()].sort().join(', ')}`;
    (PROD ? errors : warnings).push(msg);
  }
  if (missingCss.size) {
    const msg = `${missingCss.size} CSS url() reference(s) point to images not in dist/ (template decorations not yet migrated)`;
    (PROD ? errors : warnings).push(msg);
    fs.writeFileSync(path.join(ROOT, 'build', 'missing-css-assets.txt'), [...missingCss].sort().join('\n') + '\n');
  }
  return { html: htmlFiles.length, files: files.length };
}

// ---------------------------------------------------------------- main
function main() {
  const started = Date.now();
  log(`SDMC build — env: ${ENV}`);
  const cfg = loadConfig();
  validateConfig(cfg);
  if (errors.length) return finish(started);

  const data = derive(cfg);
  // FAQ answers may reference contact details from config (single source of truth).
  data.faqList = cfg.faqs.faqs.map((q) => ({ ...q, answer: engine.render(q.answer, data, `faq:${q.id}`) }));

  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(DIST, { recursive: true });

  // Pages
  const pagesDir = path.join(SRC, 'pages');
  const built = [];
  const skipped = [];
  for (const file of fs.readdirSync(pagesDir).filter((f) => f.endsWith('.html') && !f.startsWith('_'))) {
    try {
      const { meta } = splitFrontMatter(read(path.join(pagesDir, file)), file);
      if (meta.draftOnly && PROD) { skipped.push(file); continue; }   // e.g. unapproved legal pages
      const html = renderPage(`pages/${file}`, read(path.join(pagesDir, file)), data, file);
      writeFile(file, html);
      built.push({ rel: file, sitemap: meta.sitemap !== false && !meta.draftOnly && file !== '404.html' });
    } catch (e) {
      errors.push(e instanceof TemplateError ? e.message : `${file}: ${e.stack}`);
    }
  }
  const serviceTpl = path.join(pagesDir, '_service.html');
  if (fs.existsSync(serviceTpl)) {
    const src = read(serviceTpl);
    for (const service of data.allServices) {
      const rel = `services/${service.slug}.html`;
      try {
        const metaOverride = {
          title: service.seoTitle,
          description: service.seoDescription,
          heading: service.title,
          breadcrumb: [['Home', 'index.html'], ['Our Services', 'services.html'], [service.category.title, service.category.href], [service.title, null]],
        };
        const serviceCategories = data.serviceCategories.map((c) => ({
          ...c, services: c.services.map((x) => ({ ...x, isCurrent: x.slug === service.slug })),
        }));
        writeFile(rel, renderPage('pages/_service.html', src, data, rel, { service, faqList: service.faqItems, serviceCategories }, metaOverride));
        built.push({ rel, sitemap: true });
      } catch (e) {
        errors.push(e instanceof TemplateError ? `${rel}: ${e.message}` : `${rel}: ${e.stack}`);
      }
    }
  }

  const articleTpl = path.join(pagesDir, '_article.html');
  if (fs.existsSync(articleTpl)) {
    const src = read(articleTpl);
    for (const article of data.articleList) {
      const rel = article.href;
      try {
        const metaOverride = {
          title: article.title,
          description: article.excerpt,
          heading: article.title,
          breadcrumb: [['Home', 'index.html'], ['Knowledge Centre', 'knowledge-centre.html'], [article.title, null]],
          ...(article.isFixture ? { robots: 'noindex,nofollow', sitemap: false } : {}),
        };
        writeFile(rel, renderPage('pages/_article.html', src, data, rel, { article }, metaOverride));
        built.push({ rel, sitemap: !article.isFixture });
      } catch (e) {
        errors.push(e instanceof TemplateError ? `${rel}: ${e.message}` : `${rel}: ${e.stack}`);
      }
    }
  }
  if (skipped.length) log(`  skipped in production (draftOnly): ${skipped.join(', ')}`);

  // Assets: SDMC-owned
  const assetsDir = path.join(SRC, 'assets');
  for (const f of walk(assetsDir)) copyFile(f, toPosix(path.join('assets', path.relative(assetsDir, f))));
  writeFile('assets/css/sdmc-tokens.css', tokensCss(cfg.brand));

  // Assets: whitelisted template files
  const manifest = JSON.parse(read(path.join(ROOT, 'build', 'asset-manifest.json')));
  const tplRoot = path.resolve(ROOT, manifest.templateRoot);
  for (const entry of [...manifest.files, ...(manifest.images.files || [])]) {
    const from = path.join(tplRoot, entry.from);
    if (!fs.existsSync(from)) { errors.push(`asset-manifest: missing template file ${entry.from}`); continue; }
    copyFile(from, entry.to);
  }

  // robots.txt + sitemap.xml
  if (PROD) {
    writeFile('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${data.site.domain}/sitemap.xml\n`);
    const order = (r) => (r === 'index.html' ? '0' : r.includes('/') ? `2${r}` : `1${r}`);
    const urls = built.filter((b) => b.sitemap).sort((a, b) => (order(a.rel) < order(b.rel) ? -1 : 1)).map((b) => {
      const loc = b.rel === 'index.html' ? `${data.site.domain}/` : `${data.site.domain}/${b.rel}`;
      return `  <url><loc>${loc}</loc></url>`;
    });
    writeFile('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`);
  } else {
    writeFile('robots.txt', 'User-agent: *\nDisallow: /\n');
  }

  // Post-build checks
  const planned = new Set([
    ...data.navigation.main.map((n) => n.href),
    data.navigation.cta.href,
    ...data.navigation.footerQuickLinks.map((n) => n.href),
    ...data.navigation.legalLinks.map((n) => n.href),
    'services.html', '404.html',
    ...data.allServices.map((s) => s.href),
  ]);
  const stats = checkDist(planned);
  log(`  pages: ${built.length}  files in dist: ${stats.files}`);
  finish(started);
}

function finish(started) {
  for (const w of warnings) console.warn(`  ⚠ ${w}`);
  if (errors.length) {
    console.error(`\n✖ Build failed with ${errors.length} error(s):`);
    for (const e of errors) console.error(`  • ${e}`);
    process.exit(1);
  }
  log(`✔ Build OK in ${Date.now() - started} ms (${warnings.length} warning(s))`);
}

main();
