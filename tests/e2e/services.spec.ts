import { expect, test } from '@playwright/test';

// M5: /services and the 11 /services/[slug] pages (staging build).
const SLUGS = ['tax-advisory', 'auditing', 'bookkeeping-accounting', 'company-secretarial', 'payroll-epf-etf', 'business-consulting',
  'investment-analysis', 'financial-restructuring', 'erp-consulting', 'project-management', 'employee-training'];

test('every service route returns 200 with its own title, H1 and active sidebar item', async ({ request }) => {
  const titles = new Set<string>();
  for (const slug of SLUGS) {
    const res = await request.get(`/services/${slug}`);
    expect(res.status(), slug).toBe(200);
    const html = await res.text();
    const title = html.match(/<title>([^<]+)<\/title>/)?.[1] ?? '';
    expect(title, slug).toMatch(/ \| S&amp;D Management Consultants$/);
    titles.add(title);
    expect(html.match(/<h1\b/g), slug).toHaveLength(1);
    expect(html, slug).toContain(`<li class="active"><a aria-current="page" href="/services/${slug}">`);
  }
  expect(titles.size).toBe(SLUGS.length);
});

test('unknown service slugs return HTTP 404 (not 200, not a redirect)', async ({ request }) => {
  for (const path of ['/services/does-not-exist', '/services/Tax-Advisory', '/services/does-not-exist.html', '/services/tax-advisory/extra']) {
    const res = await request.get(path, { maxRedirects: 0 });
    expect(res.status(), path).toBe(404);
  }
});

// M8 adaptation (planned in M5_REPORT §6): the old URL is no longer a 404 but ONE permanent
// redirect to the new route, which answers 200.
test('the old /services/tax-advisory.html URL: one 308 hop to /services/tax-advisory', async ({ request }) => {
  const res = await request.get('/services/tax-advisory.html', { maxRedirects: 0 });
  expect(res.status()).toBe(308);
  expect(res.headers().location).toBe('/services/tax-advisory');
  expect((await request.get('/services/tax-advisory', { maxRedirects: 0 })).status()).toBe(200);
});

test('/services: title, six category anchors and all service links', async ({ page }) => {
  const problems: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push(m.text()); });
  page.on('response', (r) => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`); });
  await page.goto('/services');
  await expect(page).toHaveTitle('Our Services | S&D Management Consultants');
  await expect(page.locator('h1')).toHaveText('Our Services');
  await expect(page.locator('section.sdmc-service-category')).toHaveCount(6);
  await expect(page.locator('.sdmc-service-tile a')).toHaveCount(11);
  expect(problems).toEqual([]);
});

test('category deep link lands on the category section', async ({ page }) => {
  await page.goto('/services#erp');
  await expect(page.locator('#erp')).toBeInViewport();
});

test('a service page links work client-side: sidebar → another service, breadcrumb → category', async ({ page }) => {
  await page.goto('/services/auditing');
  const link = page.locator('.sdmc-service-menu a[href="/services/erp-consulting"]');
  const title = (await link.textContent()) ?? '';
  await link.click();
  await page.waitForURL('**/services/erp-consulting');
  await expect(page.locator('h1')).toHaveText(title);
  await expect(page.locator('.sdmc-service-menu li.active a')).toHaveAttribute('href', '/services/erp-consulting');
  await page.locator('.sdmc-crumbs a[href="/services#erp"]').click();
  await page.waitForURL('**/services#erp');
  await expect(page.locator('h1')).toHaveText('Our Services');
});
