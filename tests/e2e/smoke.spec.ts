import { expect, test } from '@playwright/test';

// Smoke test against `next start` (staging build). M4 adaptation: "/" now renders the migrated
// homepage, so the H1 is the hero heading instead of the M1 placeholder's site name; every other
// assertion is unchanged.
test('home renders statically with staging protections and no third-party traffic', async ({ page, baseURL, request }) => {
  const console: string[] = [];
  const thirdParty: string[] = [];
  const nonGet: string[] = [];
  const failed: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.push(m.text()); });
  page.on('response', (r) => { if (r.status() >= 400) failed.push(`${r.status()} ${new URL(r.url()).pathname}`); });
  page.on('request', (r) => {
    if (new URL(r.url()).origin !== new URL(baseURL ?? '').origin) thirdParty.push(r.url());
    if (r.method() !== 'GET') nonGet.push(`${r.method()} ${r.url()}`);
  });

  const response = await page.goto('/');
  expect(response?.status()).toBe(200);
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('h1')).toHaveText('Expert Guidance.Stronger Businesses.');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex,nofollow'); // M8: the static site's exact string
  expect(failed).toEqual([]);
  // M1 gap K-1 (favicon 404) is closed in M2: the brand icons are linked, as on the static site.
  expect(console).toEqual([]);
  await expect(page.locator('link[rel="icon"][type="image/svg+xml"]')).toHaveAttribute('href', '/assets/images/brand/sdmc-icon.svg');
  expect((await request.get('/assets/images/brand/favicon.png')).status()).toBe(200);
  expect(thirdParty).toEqual([]);
  expect(nonGet).toEqual([]);
});

test('content is in the pre-rendered HTML (no client-only rendering)', async ({ request }) => {
  const html = await (await request.get('/')).text();
  expect(html).toContain('<h1 id="hero-title"><span class="d-block">Expert Guidance.</span>');
  expect(html.match(/class="dreamit-service-box sdmc-service-card/g)).toHaveLength(6);
});

test('unknown routes return HTTP 404', async ({ request }) => {
  expect((await request.get('/does-not-exist')).status()).toBe(404);
  expect((await request.get('/services/does-not-exist')).status()).toBe(404);
});
