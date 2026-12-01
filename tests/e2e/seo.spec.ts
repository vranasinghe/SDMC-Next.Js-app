import { expect, test } from '@playwright/test';
import { allPages, getStaticContent } from '../../src/config/index.ts';
import { legacyRedirects } from '../../src/lib/routing/redirects.ts';
import { robotsTxt, sitemapXml } from '../../src/lib/seo/crawlFiles.ts';
import { absoluteUrl, robotsFor } from '../../src/lib/seo/pageMetadata.ts';
import { structuredData } from '../../src/lib/seo/structuredData.ts';

// M8 (TEST_MATRIX N10–N13), on the RENDERED output of whichever build is being served. The
// expectations come from the same environment (SDMC_ENV / SDMC_FIXTURES) as the build:
//   npm run build && npm run test:e2e                                  (staging)
//   SDMC_ENV=production npm run build && SDMC_ENV=production npx playwright test seo security
// Pages of the static configuration; the test server runs on the same content, seeded (prepare-db.ts).
const content = getStaticContent();
const pages = allPages(content);
const { site, seo } = content.config;
const isProduction = content.env.isProduction;

test('robots.txt is byte-identical to the static site for this environment', async ({ request }) => {
  const res = await request.get('/robots.txt');
  expect(res.status()).toBe(200);
  expect(await res.text()).toBe(robotsTxt(site.domain, isProduction));
});

test(`sitemap.xml: ${isProduction ? 'the indexable pages in the static order' : 'absent in staging (404)'}`, async ({ request }) => {
  const res = await request.get('/sitemap.xml');
  if (!isProduction) {
    expect(res.status()).toBe(404);
    return;
  }
  expect(res.status()).toBe(200);
  expect(res.headers()['content-type']).toContain('xml');
  const xml = await res.text();
  expect(xml).toBe(sitemapXml(site.domain, pages));
  expect(xml.match(/<loc>/g)).toHaveLength(18);
});

test('legacy .html URLs: exactly one permanent (308) hop to a page that answers 200', async ({ request }) => {
  const table = legacyRedirects(pages);
  expect(table.length).toBe(isProduction ? 18 : pages.length - 1);
  for (const { source, destination } of table) {
    const res = await request.get(source, { maxRedirects: 0 });
    expect(res.status(), source).toBe(308);
    expect(res.headers().location, source).toBe(destination);
    expect((await request.get(destination, { maxRedirects: 0 })).status(), destination).toBe(200);
  }
});

test('trailing slash: one hop; unknown or unpublished .html URLs: a direct 404', async ({ request }) => {
  const slash = await request.get('/about/', { maxRedirects: 0 });
  expect(slash.status()).toBe(308);
  expect(slash.headers().location).toBe('/about');
  const unknown = ['/nope.html', '/services/unknown.html', '/articles/anything.html', '/404.html', ...(isProduction ? ['/privacy-policy.html', '/terms.html'] : [])];
  for (const path of unknown) expect((await request.get(path, { maxRedirects: 0 })).status(), path).toBe(404);
});

const ENTITIES: Record<string, string> = { amp: '&', quot: '"', lt: '<', gt: '>', '#x27': "'", '#39': "'" };
const attr = (html: string, re: RegExp) => html.match(re)?.[1]?.replace(/&(amp|quot|lt|gt|#x27|#39);/g, (_, e: string) => ENTITIES[e] ?? _);

for (const page of pages) {
  const path = page.key === '404.html' ? '/this-page-does-not-exist-m8' : page.route;
  test(`${page.key}: rendered head (robots, canonical, Open Graph, Twitter) and JSON-LD`, async ({ request }) => {
    const res = await request.get(path);
    expect(res.status()).toBe(page.key === '404.html' ? 404 : 200);
    const html = await res.text();
    const head = html.slice(0, html.indexOf('</head>'));
    const url = page.key === '404.html' ? undefined : absoluteUrl(site.domain, page.route);

    const robots = [...head.matchAll(/<meta name="robots" content="([^"]*)"/g)].map((m) => m[1]);
    // The page's own value, exactly as on the static site. On 404 responses Next.js adds its own
    // "noindex" in front (F-M6-1, accepted: compatible, the combined effect is the original's).
    expect(robots).toEqual(page.key === '404.html' ? ['noindex', robotsFor(page, isProduction)] : [robotsFor(page, isProduction)]);
    expect(attr(head, /<link rel="canonical" href="([^"]*)"/)).toBe(url);
    expect(attr(head, /<meta property="og:url" content="([^"]*)"/)).toBe(url);
    expect(attr(head, /<meta property="og:title" content="([^"]*)"/)).toBe(page.title);
    expect(attr(head, /<meta property="og:description" content="([^"]*)"/)).toBe(page.description);
    expect(attr(head, /<meta property="og:type" content="([^"]*)"/)).toBe('website');
    expect(attr(head, /<meta property="og:site_name" content="([^"]*)"/)).toBe(site.name);
    expect(attr(head, /<meta property="og:locale" content="([^"]*)"/)).toBe(site.locale);
    // No Open Graph / Twitter image: the app ships no images.
    expect(attr(head, /<meta property="og:image" content="([^"]*)"/)).toBeUndefined();
    expect(attr(head, /<meta name="twitter:card" content="([^"]*)"/)).toBe(seo.twitterCard);
    expect(attr(head, /<meta name="twitter:title" content="([^"]*)"/)).toBe(page.title);
    expect(attr(head, /<meta name="twitter:image" content="([^"]*)"/)).toBeUndefined();

    const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1] ?? '');
    const expected = structuredData(content, page);
    expect(blocks).toHaveLength(expected ? 1 : 0);
    if (expected) {
      expect(blocks[0]).not.toContain('<');
      expect(JSON.parse(blocks[0] ?? '')).toEqual(expected);
      expect(blocks[0]).not.toMatch(/aggregateRating|"review"/i);
    }
  });
}

test('titles and meta descriptions are unique across all pages', () => {
  expect(new Set(pages.map((p) => p.title)).size).toBe(pages.length);
  expect(new Set(pages.map((p) => p.description)).size).toBe(pages.length);
});
