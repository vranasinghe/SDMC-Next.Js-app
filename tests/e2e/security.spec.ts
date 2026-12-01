import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { allPages, getStaticContent } from '../../src/config/index.ts';
import { securityHeaders } from '../../src/lib/security/headers.ts';
import { REVEAL_SCRIPT } from '../../src/lib/security/inline.ts';

// M8 (TEST_MATRIX N25/N26, SECURITY_MIGRATION §3.4), server hosting (docs/admin/06_SECURITY_REPORT.md
// §3): security headers and the per-request nonce CSP on the production server. Every other e2e
// spec runs under these headers too, so all the interaction tests double as "hydration works under
// the CSP".
// Pages of the static configuration; the test server runs on the same content, seeded (prepare-db.ts).
const content = getStaticContent();
const pages = allPages(content);
const routes = pages.filter((p) => p.key !== '404.html').map((p) => p.route);
const NOT_FOUND = '/this-page-does-not-exist-m8';

/** Collects CSP violations from the page and CSP-related console messages. */
async function cspProbe(page: Page) {
  const console: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.push(m.text()); });
  page.on('pageerror', (e) => console.push(`pageerror: ${e.message}`));
  await page.addInitScript(() => {
    const w = window as unknown as { __csp: string[] };
    w.__csp = [];
    document.addEventListener('securitypolicyviolation', (e) => w.__csp.push(`${e.violatedDirective} ${e.blockedURI} ${e.sample}`));
  });
  return { console, violations: () => page.evaluate(() => (window as unknown as { __csp: string[] }).__csp) };
}

const CSP = new RegExp("^default-src 'self'; script-src 'self' 'nonce-[A-Za-z0-9+/]{22}==' 'sha256-[A-Za-z0-9+/]{43}='; "
  + "style-src 'self' 'unsafe-hashes'( 'sha256-[A-Za-z0-9+/]{43}=')+; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; "
  + "object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests$");

test('every route and the 404: the header table, exactly ONE nonce-based CSP, no X-Powered-By', async ({ request }) => {
  for (const route of [...routes, NOT_FOUND]) {
    const res = await request.get(route);
    const h = res.headers();
    for (const { key, value } of securityHeaders(content.env.isProduction)) expect(h[key.toLowerCase()], `${route} ${key}`).toBe(value);
    if (content.env.isProduction) expect(h['x-robots-tag'], route).toBeUndefined();
    // One policy, as a header (also on the 404); never as a meta tag.
    const csp = h['content-security-policy'] ?? '';
    expect(csp, route).toMatch(CSP);
    expect(csp, route).not.toMatch(/unsafe-inline|unsafe-eval/);
    expect(await res.text(), route).not.toContain('http-equiv="Content-Security-Policy"');
    expect(h['x-powered-by'], route).toBeUndefined();
    expect(h['set-cookie'], route).toBeUndefined();
  }
});

test('the nonce is fresh on every request and carried by every inline script of the page', async ({ request }) => {
  const nonces = new Set<string>();
  for (let i = 0; i < 3; i++) {
    const res = await request.get('/');
    const nonce = /'nonce-([^']+)'/.exec(res.headers()['content-security-policy'] ?? '')?.[1] ?? '';
    nonces.add(nonce);
    const inline = [...(await res.text()).matchAll(/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/g)]
      .map((m) => ({ attrs: m[1] ?? '', text: m[2] ?? '' }))
      .filter((sc) => !sc.attrs.includes('application/ld+json'));
    expect(inline.length).toBeGreaterThan(0);
    // Every inline script carries the nonce, except the constant RevealBeforePaint script (allowed by hash).
    for (const sc of inline.filter((x) => !x.attrs.includes(`nonce="${nonce}"`))) expect(sc.text).toBe(REVEAL_SCRIPT);
  }
  expect(nonces.size).toBe(3);
});

for (const route of [...routes, NOT_FOUND]) {
  test(`${route}: zero CSP violations and a clean console with the CSP enforced`, async ({ page }) => {
    const probe = await cspProbe(page);
    await page.goto(route);
    await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 700) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 30)); } });
    await page.waitForLoadState('networkidle');
    // React hydrated (the Next.js runtime ran): its scripts were allowed.
    expect(await page.evaluate(() => typeof (window as unknown as { next?: { version?: string } }).next?.version)).toBe('string');
    expect(await probe.violations()).toEqual([]);
    // On the 404 route Chromium logs the document's own 404 status (the expected response); WebKit
    // does not (M9). Nothing else may appear on any route.
    const expected404 = 'Failed to load resource: the server responded with a status of 404 (Not Found)';
    expect(probe.console.filter((m) => !(route === NOT_FOUND && m === expected404))).toEqual([]);
  });
}

test('negative: an injected inline script and an unlisted style attribute are blocked', async ({ page }) => {
  const probe = await cspProbe(page);
  await page.goto('/');
  await page.evaluate(() => {
    const s = document.createElement('script');
    s.textContent = 'window.__injected = true';
    document.body.append(s);
    const d = document.createElement('div');
    d.innerHTML = '<p id="csp-style-probe" style="color: rgb(255, 0, 0)">x</p>';
    document.body.append(d);
  });
  expect(await page.evaluate(() => (window as unknown as { __injected?: boolean }).__injected)).toBeUndefined();
  expect(await page.evaluate(() => getComputedStyle(document.getElementById('csp-style-probe')!).color)).not.toBe('rgb(255, 0, 0)');
  const v = await probe.violations();
  expect(v.some((x) => x.startsWith('script-src'))).toBe(true);
  expect(v.some((x) => x.startsWith('style-src'))).toBe(true);
});

test('approved static photographs load without broken image responses', async ({ page }) => {
  const failures: string[] = [];
  page.on('response', r => { if (r.url().includes('/assets/images/sdmc/') && r.status() >= 400) failures.push(r.url()); });
  await page.goto('/');
  await expect(page.locator('.sdmc-hero-photo img')).toHaveAttribute('fetchpriority', 'high');
  await expect(page.locator('.sdmc-hero-photo source')).toHaveAttribute('media', '(max-width: 767px)');
  expect(failures).toEqual([]);
});
