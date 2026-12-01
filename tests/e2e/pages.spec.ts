import { expect, test } from '@playwright/test';

// M6: the remaining pages on the staging build.
const PAGES: Array<[string, string, string]> = [
  ['/about', 'About Us | S&D Management Consultants', 'About Us'],
  ['/industries', 'Industries & Client Segments | S&D Management Consultants', 'Industries We Serve'],
  ['/knowledge-centre', 'Knowledge Centre | S&D Management Consultants', 'Knowledge Centre'],
  ['/consultation', 'Book a Consultation | S&D Management Consultants', 'Book a Consultation'],
  ['/contact', 'Contact Us | S&D Management Consultants', 'Contact Us'],
  ['/privacy-policy', 'Privacy Policy (Draft) | S&D Management Consultants', 'Privacy Policy'],
  ['/terms', 'Terms of Use (Draft) | S&D Management Consultants', 'Terms of Use'],
];

for (const [path, title, h1] of PAGES) {
  test(`${path}: 200, title, single H1, staging noindex, clean console`, async ({ page }) => {
    const problems: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push(m.text()); });
    page.on('response', (r) => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`); });
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    await expect(page).toHaveTitle(title);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('h1')).toHaveText(h1);
    // M8: the static site's exact robots string ("noindex,nofollow"; Next.js wrote "noindex, nofollow" until M7).
    await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute('content', 'noindex,nofollow');
    expect(problems).toEqual([]);
  });
}

test('legal drafts are reachable in staging only by URL: not linked in the footer while unapproved', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('footer a[href="/privacy-policy"], footer a[href="/terms"]')).toHaveCount(0);
  await page.goto('/privacy-policy');
  await expect(page.locator('.sdmc-legal .sdmc-notice')).toContainText('Draft.');
});

test('custom 404: status 404 for unknown URLs, the 404 page inside the shared layout', async ({ page }) => {
  const res = await page.goto('/no-such-page');
  expect(res?.status()).toBe(404);
  await expect(page).toHaveTitle('Page Not Found | S&D Management Consultants');
  await expect(page.locator('h1#nf-title')).toHaveText('Page Not Found');
  await expect(page.locator('header.sdmc-site-header')).toBeVisible();
  await expect(page.locator('main#main')).toHaveClass('sdmc-404-page');
});

test('no articles are published: article URLs are 404', async ({ request }) => {
  expect((await request.get('/articles/fixture-payroll-records')).status()).toBe(404);
  expect((await request.get('/articles/anything')).status()).toBe(404);
});

test('industry anchors from the homepage land on the right segment', async ({ page }) => {
  await page.goto('/industries#startups');
  await expect(page.locator('#startups')).toBeInViewport();
});
