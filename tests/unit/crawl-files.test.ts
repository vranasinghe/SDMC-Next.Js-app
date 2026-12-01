import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { readFixtureArticles, validateConfigObjects } from '../../src/config/load.ts';
import { allPages } from '../../src/config/pages.ts';
import { buildContent } from '../../src/config/repositories.ts';
import { legacyRedirects } from '../../src/lib/routing/redirects.ts';
import { toRoute } from '../../src/lib/routing/legacy.ts';
import { robotsTxt, sitemapXml } from '../../src/lib/seo/crawlFiles.ts';
import { production, rawConfig, staging, stagingWithFixtures } from '../helpers/config.ts';

// N12: robots.txt and sitemap.xml compared with what the static site actually wrote (M0 inventory).
const inventory = (env: string) => JSON.parse(fs.readFileSync(path.resolve('tests', 'fixtures', 'm0', `inventory-${env}.json`), 'utf8')) as {
  robots_txt: string; sitemap: string[] | null;
};
const config = validateConfigObjects(rawConfig()).config;
const DOMAIN = config.site.domain;

describe('robots.txt', () => {
  it('byte-identical to the static production and staging files', () => {
    expect(robotsTxt(DOMAIN, true)).toBe(inventory('production').robots_txt);
    expect(robotsTxt(DOMAIN, false)).toBe(inventory('staging').robots_txt);
  });
});

describe('sitemap.xml (production)', () => {
  const xml = sitemapXml(DOMAIN, allPages(buildContent(config, production)));
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  it('the same 18 URLs in the same order as the static sitemap, adapted to routes', () => {
    const original = inventory('production').sitemap ?? [];
    expect(original).toHaveLength(18);
    expect(locs).toEqual(original.map((u) => (u === `${DOMAIN}/` ? u : DOMAIN + toRoute(u.slice(DOMAIN.length + 1)))));
  });
  it('homepage first; no 404, drafts or fixtures; well-formed', () => {
    expect(locs[0]).toBe(`${DOMAIN}/`);
    expect(xml).not.toMatch(/404|privacy|terms|fixture/);
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n')).toBe(true);
  });
  it('the static staging build had no sitemap', () => {
    expect(inventory('staging').sitemap).toBeNull();
  });
});

describe('legacy .html redirects (N10)', () => {
  it('production: one entry per published page except 404, each to its route; no drafts', () => {
    const r = legacyRedirects(allPages(buildContent(config, production)));
    expect(r).toHaveLength(18);
    expect(r).toContainEqual({ source: '/index.html', destination: '/' });
    expect(r).toContainEqual({ source: '/about.html', destination: '/about' });
    expect(r).toContainEqual({ source: '/services/tax-advisory.html', destination: '/services/tax-advisory' });
    expect(r.map((x) => x.source)).not.toContain('/privacy-policy.html');
    expect(r.map((x) => x.source)).not.toContain('/404.html');
  });
  it('staging publishes the drafts, so their redirects exist; fixture builds add the fixture articles', () => {
    expect(legacyRedirects(allPages(buildContent(config, staging))).map((x) => x.source)).toEqual(expect.arrayContaining(['/privacy-policy.html', '/terms.html']));
    const fx = buildContent(config, stagingWithFixtures, readFixtureArticles(undefined, config.articles.categories));
    expect(legacyRedirects(allPages(fx)).filter((x) => x.source.startsWith('/articles/'))).toHaveLength(3);
  });
  it('no chains: no destination is itself a source', () => {
    const r = legacyRedirects(allPages(buildContent(config, production)));
    const sources = new Set(r.map((x) => x.source));
    expect(r.filter((x) => sources.has(x.destination))).toEqual([]);
  });
});
