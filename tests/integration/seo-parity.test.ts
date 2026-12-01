// N11/N13 (docs/nextjs/TEST_MATRIX.md): page metadata and JSON-LD must equal what the ORIGINAL
// build engine (sdmc/build/build.mjs pageContext() + jsonLd()) produces for the same page, with
// the one documented adaptation: `.html` URLs become extensionless routes (decision D-5), and the
// 404 page has no canonical/og:url (M0 finding F-04).
import { beforeAll, describe, expect, it } from 'vitest';
import { readFixtureArticles, validateConfigObjects } from '../../src/config/load.ts';
import { allPages, readFrontMatter } from '../../src/config/pages.ts';
import type { PageMeta } from '../../src/config/pages.ts';
import { buildContent } from '../../src/config/repositories.ts';
import type { Content } from '../../src/config/repositories.ts';
import type { Env } from '../../src/lib/env.ts';
import { toRoute } from '../../src/lib/routing/legacy.ts';
import { pageMetadata } from '../../src/lib/seo/pageMetadata.ts';
import { structuredData } from '../../src/lib/seo/structuredData.ts';
import { production, rawConfig, staging, stagingWithFixtures } from '../helpers/config.ts';
import { loadOracle } from './oracle.ts';
import type { Oracle } from './oracle.ts';

const DOMAIN = 'https://sdmc.lk';
const unescape = (v: string) => v.replace(/&(amp|lt|gt|quot|#39);/g, (_, e: string) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[e] ?? _);

/** The documented adaptation: https://sdmc.lk/services.html#tax → https://sdmc.lk/services#tax. */
function adaptUrl(v: string): string {
  if (!v.startsWith(`${DOMAIN}/`) || !/\.html(#|$)/.test(v)) return v;
  return DOMAIN + toRoute(v.slice(DOMAIN.length + 1));
}
function adaptDeep(v: unknown): unknown {
  if (typeof v === 'string') return adaptUrl(v);
  if (Array.isArray(v)) return v.map(adaptDeep);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, adaptDeep(x)]));
  return v;
}

/** Removes every `image` property (the app ships no images, so its JSON-LD has none). */
function withoutImage(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(withoutImage);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).filter(([k]) => k !== 'image').map(([k, x]) => [k, withoutImage(x)]));
  return v;
}

/** build.mjs main()/renderPage(): front-matter + per-page overrides, `{{ }}` text interpolated. */
function originalContext(oracle: Oracle, data: any, page: PageMeta): { ctx: any; service?: unknown } { // eslint-disable-line @typescript-eslint/no-explicit-any -- untyped legacy engine
  let meta: Record<string, unknown>;
  let service: any; // eslint-disable-line @typescript-eslint/no-explicit-any -- untyped legacy engine
  if (page.key.startsWith('services/')) {
    service = data.allServices.find((s: { slug: string }) => `services/${s.slug}.html` === page.key);
    meta = { ...readFrontMatter('_service.html'), title: service.seoTitle, description: service.seoDescription, heading: service.title,
      breadcrumb: [['Home', 'index.html'], ['Our Services', 'services.html'], [service.category.title, service.category.href], [service.title, null]] };
  } else if (page.key.startsWith('articles/')) {
    const article = data.articleList.find((a: { href: string }) => a.href === page.key);
    meta = { ...readFrontMatter('_article.html'), title: article.title, description: article.excerpt, heading: article.title,
      breadcrumb: [['Home', 'index.html'], ['Knowledge Centre', 'knowledge-centre.html'], [article.title, null]],
      ...(article.isFixture ? { robots: 'noindex,nofollow', sitemap: false } : {}) };
  } else {
    meta = { ...readFrontMatter(page.key) };
  }
  for (const k of ['title', 'fullTitle', 'description', 'heading']) {
    const v = meta[k];
    if (typeof v === 'string' && v.includes('{{')) meta[k] = unescape(oracle.engine.render(v, data, k));
  }
  return { ctx: oracle.pageContext(data, meta, page.key), service };
}

const variants: Array<{ name: string; env: Env; oracleEnv: 'staging' | 'production'; fixtures: boolean; pages: number }> = [
  { name: 'staging', env: staging, oracleEnv: 'staging', fixtures: false, pages: 21 },
  { name: 'production', env: production, oracleEnv: 'production', fixtures: false, pages: 19 },
  { name: 'staging + fixtures', env: stagingWithFixtures, oracleEnv: 'staging', fixtures: true, pages: 24 },
];

for (const v of variants) {
  describe(`SEO parity with build.mjs (${v.name})`, () => {
    let oracle: Oracle;
    let data: any; // eslint-disable-line @typescript-eslint/no-explicit-any -- untyped legacy engine
    let content: Content;
    beforeAll(async () => {
      oracle = await loadOracle({ env: v.oracleEnv, fixtures: v.fixtures });
      const raw = rawConfig();
      data = oracle.derive(raw);
      const { config } = validateConfigObjects(raw);
      content = buildContent(config, v.env, v.fixtures ? readFixtureArticles(undefined, config.articles.categories) : []);
    });

    it(`covers all ${v.pages} pages`, () => {
      expect(allPages(content)).toHaveLength(v.pages);
    });

    it('JSON-LD: the same graph node for node (URLs adapted), or none where the original has none', () => {
      for (const page of allPages(content)) {
        const { ctx, service } = originalContext(oracle, data, page);
        const original = oracle.jsonLd(data, ctx, service);
        // Deliberate difference: the app ships no images, so nodes carry no `image` property.
        expect(structuredData(content, page), page.key).toEqual(original === null ? null : withoutImage(adaptDeep(JSON.parse(original))));
      }
    });

    it('title, description, robots, canonical, Open Graph and Twitter equal the original head', () => {
      for (const page of allPages(content)) {
        const { ctx } = originalContext(oracle, data, page);
        const o = ctx.page;
        const m = pageMetadata(page, content);
        const is404 = page.key === '404.html';
        expect(m.title, page.key).toBe(o.title);
        expect(m.description, page.key).toBe(o.description);
        expect(m.robots, page.key).toBe(o.robots);
        expect(m.alternates?.canonical, page.key).toBe(is404 ? undefined : adaptUrl(o.canonical));
        expect(m.openGraph, page.key).toEqual({
          type: 'website', siteName: data.site.name, locale: data.site.locale, title: o.title, description: o.description,
          ...(is404 ? {} : { url: adaptUrl(o.canonical) }),
        });
        // Deliberate difference: no Open Graph / Twitter image (the app ships no images).
        expect(m.twitter, page.key).toEqual({ card: data.seo.twitterCard, title: o.title, description: o.description });
      }
    });
  });
}

describe('JSON-LD node types per page (production)', () => {
  it('home: ProfessionalService only; inner pages: BreadcrumbList; service pages: BreadcrumbList + Service; 404: none', () => {
    const { config } = validateConfigObjects(rawConfig());
    const c = buildContent(config, production);
    const types = (p: PageMeta) => ((structuredData(c, p)?.['@graph'] as Array<{ '@type': string }> | undefined) ?? []).map((n) => n['@type']);
    for (const p of allPages(c)) {
      const expected = p.key === 'index.html' ? ['ProfessionalService'] : p.key === '404.html' ? [] : p.key.startsWith('services/') ? ['BreadcrumbList', 'Service'] : ['BreadcrumbList'];
      expect(types(p), p.key).toEqual(expected);
      expect(JSON.stringify(structuredData(c, p) ?? {}), p.key).not.toMatch(/aggregateRating|"review"/i);
    }
  });
});
