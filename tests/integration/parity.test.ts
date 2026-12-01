// N4/N5 (docs/nextjs/TEST_MATRIX.md): the Next.js content layer must accept and reject exactly
// what the original build accepts and rejects, and derive the same content from it.
import { beforeAll, describe, expect, it } from 'vitest';
import { readFixtureArticles, validateConfigObjects } from '../../src/config/load.ts';
import { buildContent, getRelatedServices } from '../../src/config/repositories.ts';
import { fromLegacyBody } from '../../src/lib/content/article-body.ts';
import type { Content } from '../../src/config/repositories.ts';
import { tokensCss } from '../../src/config/tokens.ts';
import { toRoute } from '../../src/lib/routing/legacy.ts';
import { rawConfig, staging, stagingWithFixtures, validate } from '../helpers/config.ts';
import { ORIGINAL_RULE_MUTATIONS } from '../helpers/mutations.ts';
import { loadOracle, oracleValidate } from './oracle.ts';
import type { Oracle } from './oracle.ts';

let oracle: Oracle;
let oracleFx: Oracle;
beforeAll(async () => {
  oracle = await loadOracle({ env: 'staging', fixtures: false });
  oracleFx = await loadOracle({ env: 'staging', fixtures: true });
});

const unescape = (v: string) => v.replace(/&(amp|lt|gt|quot|#39);/g, (_, e: string) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[e] ?? _);
const slugOf = (legacyHref: string) => legacyHref.replace(/^services\//, '').replace(/\.html$/, '');

function ours(withFixtures = false): Content {
  const { config } = validateConfigObjects(rawConfig());
  const fixtures = withFixtures ? readFixtureArticles(undefined, config.articles.categories) : [];
  return buildContent(config, withFixtures ? stagingWithFixtures : staging, fixtures);
}

describe('validation parity with sdmc/build/build.mjs validateConfig()', () => {
  it('both accept the real configuration with the same warnings', () => {
    const raw = rawConfig();
    const o = oracleValidate(oracle, raw);
    const n = validate(raw);
    expect(o.errors).toEqual([]);
    expect(n.errors).toEqual([]);
    expect(n.warnings).toEqual(expect.arrayContaining(o.warnings));
  });

  for (const m of ORIGINAL_RULE_MUTATIONS) {
    it(`same outcome for: ${m.name}`, () => {
      const raw = rawConfig();
      m.apply(raw);
      const o = oracleValidate(oracle, raw);
      const n = validate(raw);
      if (m.expect) {
        expect(o.errors.join('\n')).toContain(m.expect);
        // every message the original build reports is reported identically
        expect(n.errors).toEqual(expect.arrayContaining(o.errors));
      } else {
        expect(o.errors).toEqual([]);
        expect(n.errors).toEqual([]);
        expect(o.warnings.join('\n')).toContain(m.warn);
        expect(n.warnings).toEqual(expect.arrayContaining(o.warnings));
      }
    });
  }
});

describe('repository parity with sdmc/build/build.mjs derive()', () => {
  it('service categories: order, fields, photos, membership and count labels', () => {
    const data = oracle.derive(rawConfig());
    const expected = data.serviceCategories.map(({ services, photo, href, ...rest }: any) => ({ // eslint-disable-line @typescript-eslint/no-explicit-any
      ...rest, href: toRoute(href), photo: photo[0] ?? null, serviceSlugs: services.map((s: { slug: string }) => s.slug),
    }));
    expect(ours().categories).toEqual(expected);
  });

  it('services: order and every merged field (base + details + FAQ items + photo)', () => {
    const data = oracle.derive(rawConfig());
    const expected = data.allServices.map(({ category, related, href, photo, ...rest }: any) => ({ // eslint-disable-line @typescript-eslint/no-explicit-any
      ...rest, href: toRoute(href), photo: photo[0] ?? null,
      categoryTitle: category.title, categoryIcon: category.icon, categoryHref: toRoute(category.href),
    }));
    expect(ours().services).toEqual(expected);
  });

  it('related services for all 11 services', () => {
    const data = oracle.derive(rawConfig());
    const content = ours();
    for (const s of data.allServices) {
      const expected = s.related.map((r: { title: string; summary: string; href: string; icon: string; categoryTitle: string }) => ({
        slug: slugOf(r.href), title: r.title, summary: r.summary, href: toRoute(r.href), icon: r.icon, categoryTitle: r.categoryTitle,
      }));
      expect(getRelatedServices(content, s.slug), s.slug).toEqual(expected);
    }
  });

  it('industries with their related services', () => {
    const data = oracle.derive(rawConfig());
    const expected = data.industryList.map((i: any) => ({ // eslint-disable-line @typescript-eslint/no-explicit-any
      ...i,
      relatedServices: i.relatedServices.map((r: { title: string; href: string }) => ({ slug: slugOf(r.href), title: r.title, href: toRoute(r.href) })),
    }));
    expect(ours().industries).toEqual(expected);
  });

  // Ours are structured blocks; the original's legacy { heading?, text } bodies convert 1:1.
  const asBlocks = (body: any) => (Array.isArray(body) && body[0]?.type ? body : fromLegacyBody(body ?? [])); // eslint-disable-line @typescript-eslint/no-explicit-any

  it('articles (with test fixtures): order, display dates, category slugs and related articles', () => {
    const data = oracleFx.derive(rawConfig());
    // `route` converts the original's .html links; ours are already routes.
    const project = (a: any, route: (h: string) => string) => ({ // eslint-disable-line @typescript-eslint/no-explicit-any
      slug: a.slug, title: a.title, category: a.category, excerpt: a.excerpt, date: a.date, reviewedDate: a.reviewedDate,
      body: asBlocks(a.body), references: a.references ?? [], taxYear: a.taxYear, reviewer: a.reviewer,
      href: route(a.href), dateDisplay: a.dateDisplay, reviewedDisplay: a.reviewedDisplay, categorySlug: a.categorySlug,
      hasReferences: a.hasReferences, isFixture: !!a.isFixture,
      related: a.related.map((r: { href: string }) => ({ ...r, href: route(r.href) })),
    });
    expect(data.articleList.length).toBeGreaterThan(0);
    expect(ours(true).articles.map((a) => project(a, (h) => h))).toEqual(data.articleList.map((a: unknown) => project(a, toRoute)));
  });

  it('articles without fixtures: none published (empty state), as the original', () => {
    expect(oracle.derive(rawConfig()).articleList).toEqual([]);
    expect(ours().articles).toEqual([]);
  });

  it('FAQ answers resolve {{ … }} placeholders to the same visible text', () => {
    const data = oracle.derive(rawConfig());
    const expected = rawConfig().faqs.faqs.map((q: { id: string; question: string; answer: string }) => ({
      id: q.id, question: q.question, answer: unescape(oracle.engine.render(q.answer, data, `faq:${q.id}`)),
    }));
    expect(ours().faqs).toEqual(expected);
  });

  it('design tokens CSS is byte-identical', () => {
    const brand = rawConfig().brand;
    expect(tokensCss(brand)).toBe(oracle.tokensCss(brand));
  });
});
