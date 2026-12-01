import fs from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// Admin sign-in, shell and dashboard on the production build (journeys 1–3 and 18–20 of the
// brief: sign in, see the dashboard, sign out, protected routes, responsive shell).
// The test Owner and its per-run password come from tests/e2e/prepare-db.ts.

// Read on use: the file is written by global setup, after the spec files are collected.
let ownerCache: { email: string; password: string } | undefined;
const owner = () => (ownerCache ??= JSON.parse(fs.readFileSync('.data/e2e-owner.json', 'utf8')) as { email: string; password: string });

/** Fails the test on any CSP violation the page reports. */
function watchCsp(page: Page): string[] {
  const violations: string[] = [];
  page.on('console', (m) => { if (/Content Security Policy|Content-Security-Policy/i.test(m.text())) violations.push(m.text()); });
  return violations;
}

async function signIn(page: Page, email = owner().email, password = owner().password) {
  // React resets the form when the previous attempt's action settles; type only after that.
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeEnabled();
  await page.getByLabel('E-mail address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  // Waits for the Server Action's answer, so consecutive attempts never overlap.
  const answered = page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname.startsWith('/admin/login'));
  await page.getByRole('button', { name: 'Sign in' }).click();
  await answered;
}

test.describe('admin authentication', () => {
  test('protected pages redirect to sign-in, which is private and loads no public CSS', async ({ page }) => {
    const csp = watchCsp(page);
    const response = await page.goto('/admin/services');
    await expect(page).toHaveURL(/\/admin\/login\?next=%2Fadmin%2Fservices$/);
    expect(response?.headers()['x-robots-tag']).toContain('noindex');
    expect(response?.headers()['cache-control']).toContain('no-store');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    // Only the icon-font subset (used by the icon pickers) is shared with the public site.
    await expect(page.locator('link[href$="bootstrap.min.css"]')).toHaveCount(0);
    await expect(page.locator('link[href*="/assets/css/sdmc-"]')).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toBeVisible();
    // No registration and no fake reset flow.
    await expect(page.getByRole('link', { name: /register|sign up|create account|forgot/i })).toHaveCount(0);
    expect(csp).toEqual([]);
  });

  test('a wrong password gets one generic answer', async ({ page }, info) => {
    await page.goto('/admin/login');
    await signIn(page, `stranger-${info.project.name}@example.test`, 'not-the-password-123');
    await expect(page.locator('form').getByRole('alert')).toHaveText('The e-mail address or password is incorrect.');
    await expect(page.getByLabel('E-mail address')).toHaveValue(`stranger-${info.project.name}@example.test`);
    await expect(page.getByLabel('Password', { exact: true })).toHaveValue('');
  });

  test('repeated failures pause signing in for that account', async ({ page }, info) => {
    const email = `locked-${info.project.name}@example.test`;
    await page.goto('/admin/login');
    for (let i = 0; i < 5; i++) {
      await signIn(page, email, `wrong-password-${i}-x`);
      await expect(page.locator('form').getByRole('alert')).toContainText('incorrect');
    }
    await signIn(page, email, 'wrong-password-final');
    await expect(page.locator('form').getByRole('alert')).toContainText('signing in is paused');
  });

  test('sign in, dashboard, sign out', async ({ page, context }) => {
    const csp = watchCsp(page);
    await page.goto('/admin/login?next=/admin');
    await signIn(page);
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible();
    await expect(page).toHaveTitle('Dashboard · SDMC Admin');

    // Real figures from the seeded content (tests/e2e/prepare-db.ts imports today's website).
    const services = page.getByRole('row', { name: /^Services/ });
    await expect(services.getByRole('cell').first()).toHaveText(/^\d+$/);
    expect(Number(await services.getByRole('cell').first().textContent())).toBeGreaterThan(0);
    await expect(page.getByRole('link', { name: 'Manage FAQs' })).toHaveAttribute('href', '/admin/faqs');
    await expect(page.getByRole('navigation', { name: 'Quick actions' }).getByRole('link')).toHaveCount(4);

    // Activity in Sri Lanka time, newest first: this sign-in (other tests may log entries in parallel).
    const activity = page.getByRole('region', { name: 'Recent activity' });
    const signedIn = activity.getByRole('listitem').filter({ hasText: 'Signed in' }).first();
    await expect(signedIn).toBeVisible();
    await expect(signedIn).toContainText('E2E Owner');

    // Shell: brief's navigation, header and active state.
    const workspace = page.getByRole('navigation', { name: 'Workspace' });
    for (const label of ['Dashboard', 'Services', 'Industries', 'Consultants', 'Knowledge Centre', 'FAQs', 'Media Library']) {
      await expect(workspace.getByRole('link', { name: label, exact: true })).toBeVisible();
    }
    await expect(workspace.getByRole('link', { name: 'Dashboard', exact: true })).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('link', { name: /View site/ })).toHaveAttribute('href', '/');
    await expect(page.getByRole('link', { name: 'My account: E2E Owner' })).toBeVisible();

    // The session cookie is HttpOnly, Secure and prefixed.
    const cookie = (await context.cookies()).find((c) => c.name.includes('sdmc.session_token'));
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.secure).toBe(true);
    expect(cookie?.name.startsWith('__Secure-')).toBe(true);

    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/admin\/login\?signedOut=1$/);
    await expect(page.getByRole('status')).toHaveText('You have been signed out.');

    // The old cookie no longer opens anything: the session was deleted on the server.
    if (cookie) await context.addCookies([cookie]);
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/admin\/login/);
    expect(csp).toEqual([]);
  });

  test('the post-sign-in destination is limited to admin paths', async ({ page }) => {
    await page.goto('/admin/login?next=https://example.com/admin');
    await signIn(page);
    await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/admin$/);
  });

  test('unknown admin pages answer 404 inside the shell', async ({ page }) => {
    await page.goto('/admin/login');
    await signIn(page);
    await expect(page).toHaveURL(/\/admin$/);
    const response = await page.goto('/admin/no-such-page');
    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Workspace' })).toBeVisible();
  });
});

test.describe('admin shell, responsive', () => {
  test('phone: drawer navigation and no sideways scrolling', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/admin/login');
    await signIn(page);
    await expect(page).toHaveURL(/\/admin$/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);

    const sidebar = page.getByRole('complementary', { name: 'Admin navigation' });
    await expect(sidebar).toBeHidden();
    await page.getByRole('button', { name: 'Open navigation' }).click();
    await expect(sidebar).toBeVisible();
    await expect(page.getByRole('button', { name: 'Close navigation' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(sidebar).toBeHidden();
    await expect(page.getByRole('button', { name: 'Open navigation' })).toBeFocused();
  });

  test('desktop: the sidebar collapses to a rail and remembers it', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/admin/login');
    await signIn(page);
    await expect(page).toHaveURL(/\/admin$/);
    const sidebar = page.locator('#admin-sidebar');
    expect(Math.round((await sidebar.boundingBox())!.width)).toBe(248);
    await page.getByRole('button', { name: 'Collapse sidebar' }).click();
    await expect.poll(async () => Math.round((await sidebar.boundingBox())!.width)).toBe(72);
    await page.reload();
    expect(Math.round((await sidebar.boundingBox())!.width)).toBe(72);
    await expect(page.getByRole('navigation', { name: 'Workspace' }).getByRole('link', { name: 'Services', exact: true })).toBeVisible(); // still named for assistive tech
  });

  test('the public website keeps its own stylesheets and none of the admin CSS', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('link[rel="stylesheet"][href$="bootstrap.min.css"]')).toHaveCount(1);
    const sheets = await page.evaluate(() => [...document.styleSheets].map((s) => s.href ?? ''));
    expect(sheets.some((h) => /admin/.test(h))).toBe(false);
  });
});
