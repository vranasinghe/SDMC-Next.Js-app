import { expect, test } from '@playwright/test';
import { ORIGIN } from './global-setup.ts';

// M4: the migrated homepage on the real "/" route (staging build).
test('home: clean console, no failed, non-GET or third-party requests', async ({ page }) => {
  const problems: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push(`${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('response', (r) => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`); });
  page.on('request', (r) => {
    if (!r.url().startsWith(ORIGIN)) problems.push(`third-party ${r.url()}`);
    if (r.method() !== 'GET') problems.push(`${r.method()} ${r.url()}`);
  });
  const res = await page.goto('/');
  expect(res?.status()).toBe(200);
  await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 800) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 50)); } });
  await page.waitForLoadState('networkidle');
  expect(problems).toEqual([]);
});

test('home: the important content is in the pre-rendered HTML', async ({ request }) => {
  const html = await (await request.get('/')).text();
  for (const text of ['Expert Guidance.', 'Tax Advisory &amp; Compliance', 'Individuals &amp; Professionals', 'Request a Consultation', '+94 11 259 1359', 'Articles coming soon']) {
    expect(html, text).toContain(text);
  }
  expect(html).toContain('class="sdmc-home"');
});

test('home: the consultation form submits nothing', async ({ page }) => {
  // M7 adaptation: until M7 the submit button stayed disabled; it is now enabled after hydration
  // (as on the static site with JavaScript). The privacy assertions are unchanged: pressing Enter
  // and submitting run client-side validation only and send no request.
  const sent: string[] = [];
  page.on('request', (r) => { if (r.method() !== 'GET') sent.push(r.url()); });
  await page.goto('/');
  await page.fill('#cf-name', 'Test Person');
  await page.fill('#cf-email', 'test@example.invalid');
  await expect(page.locator('#consultation-form button[type="submit"]')).toBeEnabled();
  await page.locator('#cf-name').press('Enter');
  await expect(page.locator('#cf-error-summary')).toBeVisible();
  await page.waitForTimeout(300);
  expect(sent).toEqual([]);
  await expect(page).toHaveURL(/\/$/);
});

test('home: the 13 sections are present in order', async ({ page }) => {
  await page.goto('/');
  const ids = await page.$$eval('main > section', (els) => els.map((e) => e.getAttribute('aria-labelledby') ?? e.getAttribute('aria-label')));
  expect(ids).toEqual(['hero-title', 'Core expertise', 'about-title', 'services-title', 'why-title', 'principles-title', 'industries-title',
    'process-title', 'team-title', 'Frequently asked questions and consultation request', 'knowledge-title', 'cta-title']);
});
