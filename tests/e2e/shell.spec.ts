import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { ORIGIN } from './global-setup.ts';

// M3: behaviour of the shared layout islands, ported from sdmc.js (docs/nextjs/COMPONENT_MAPPING.md §4).
// Runs against the real routes of the staging build (M6 removed the temporary /shell-preview harness).

const PAGES: Array<[string, string]> = [['home', '/'], ['about', '/about'], ['services', '/services'], ['service', '/services/auditing'],
  ['consultation', '/consultation'], ['contact', '/contact'], ['404', '/does-not-exist'], ['terms (staging draft)', '/terms']];

/** Collects problems; `expected404` is the one document URL allowed to answer 404 (the 404 page test). */
function watch(page: Page, expected404: string | null = null) {
  const problems: string[] = [];
  let expected404Logged = false;
  page.on('console', (m) => {
    if (m.type() !== 'error' && m.type() !== 'warning') return;
    // On the 404 test the browser logs the expected 404 document response once; that IS the behaviour under test.
    if (expected404 && !expected404Logged && m.type() === 'error' && /status of 404/.test(m.text())) { expected404Logged = true; return; }
    problems.push(`console ${m.type()}: ${m.text()}`);
  });
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('response', (r) => {
    if (r.status() >= 400 && !(r.status() === 404 && expected404 && new URL(r.url()).pathname === expected404)) problems.push(`${r.status()} ${r.url()}`);
  });
  page.on('request', (r) => {
    if (!r.url().startsWith(ORIGIN)) problems.push(`third-party ${r.url()}`);
    if (r.method() !== 'GET') problems.push(`${r.method()} ${r.url()}`);
  });
  return problems;
}

test.describe('hydration and network', () => {
  for (const [name, path] of PAGES) {
    test(`${name}: no hydration warnings, console errors, failed or third-party requests`, async ({ page }) => {
      const problems = watch(page, path === '/does-not-exist' ? path : null);
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      // Interact so every island has hydrated and run its effects.
      await page.mouse.wheel(0, 600);
      await page.waitForTimeout(200);
      expect(problems).toEqual([]);
    });
  }
});

test.describe('desktop (1440)', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('active navigation item and CTA are marked as in the static site', async ({ page }) => {
    await page.goto('/about');
    const about = page.locator('.consen_menu .nav_scroll > li', { has: page.locator('a[href="/about"]') });
    await expect(about).toHaveClass('is-current');
    await expect(about.locator('> a')).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('.consen_menu [aria-current]')).toHaveCount(1);
    await page.goto('/consultation');
    await expect(page.locator('.sdmc-header-cta a')).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('.consen_menu [aria-current]')).toHaveCount(0);
  });

  test('sticky header: .sticky from scrollY >= 100, removed back at the top', async ({ page }) => {
    await page.goto('/');
    const bar = page.locator('#sticky-header');
    await expect(bar).not.toHaveClass(/\bsticky\b/);
    await page.evaluate(() => window.scrollTo(0, 150));
    await expect(bar).toHaveClass(/\bsticky\b/);
    await page.evaluate(() => window.scrollTo(0, 99));
    await expect(bar).not.toHaveClass(/\bsticky\b/);
  });

  test('sticky header is applied on load when the page opens scrolled', async ({ page }) => {
    // M9: the page opens scrolled via a deep fragment. Until M8 the test scrolled and reloaded, which
    // relies on the browser restoring the scroll position; WebKit does not, so the precondition
    // never held there. The behaviour under test is unchanged.
    await page.goto('/industries#startups');
    await page.waitForFunction(() => window.scrollY >= 100);
    await expect(page.locator('#sticky-header')).toHaveClass(/\bsticky\b/);
  });

  test('back to top: visible after 300px, click returns to top and focuses #main', async ({ page }) => {
    await page.goto('/services');
    const btn = page.locator('.sdmc-back-to-top');
    await expect(btn).not.toHaveClass(/is-visible/);
    await page.evaluate(() => window.scrollTo(0, 301));
    await expect(btn).toHaveClass(/is-visible/);
    await btn.click();
    await page.waitForFunction(() => window.scrollY === 0);
    await expect(page.locator('#main')).toBeFocused();
  });

  test('services dropdown opens on focus; Escape returns focus to the link and hides it until focus leaves', async ({ page }) => {
    await page.goto('/');
    const item = page.locator('.consen_menu .nav_scroll > li', { has: page.locator('.sub-menu') });
    const sub = item.locator('.sub-menu');
    await item.locator('> a').focus();
    await expect(sub).toHaveCSS('visibility', 'visible');
    await sub.locator('a').first().focus();
    await page.keyboard.press('Escape');
    await expect(item.locator('> a')).toBeFocused();
    await expect(sub).toHaveCSS('visibility', 'hidden');
    // Leaving the item restores CSS control (:focus-within / :hover).
    await page.locator('.sdmc-header-cta a').focus();
    await expect(sub).toHaveAttribute('style', /^\s*$/);
    await item.locator('> a').focus();
    await expect(sub).toHaveCSS('visibility', 'visible');
  });
});

test.describe('mobile (375)', () => {
  test.use({ viewport: { width: 375, height: 800 } });

  test('menu: toggle, body class, Escape closes and returns focus', async ({ page }) => {
    await page.goto('/about');
    const toggle = page.locator('.sdmc-menu-toggle');
    const panel = page.locator('#sdmc-mobile-panel');
    await expect(panel).toBeHidden();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await toggle.click();
    await expect(panel).toBeVisible();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('body')).toHaveClass(/sdmc-menu-open/);
    await panel.locator('a').first().focus();
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await expect(toggle).toBeFocused();
    await expect(page.locator('body')).not.toHaveClass(/sdmc-menu-open/);
    await toggle.click();
    await toggle.click();
    await expect(panel).toBeHidden();
  });

  test('menu: services sub-menu is a nested disclosure', async ({ page }) => {
    await page.goto('/');
    await page.locator('.sdmc-menu-toggle').click();
    const subToggle = page.locator('.sdmc-subnav-toggle');
    const sub = page.locator('#sdmc-subnav-services');
    await expect(sub).toBeHidden();
    await subToggle.click();
    await expect(subToggle).toHaveAttribute('aria-expanded', 'true');
    await expect(sub.locator('a')).toHaveCount(6);
    await subToggle.click();
    await expect(sub).toBeHidden();
  });

  test('menu closes when keyboard focus leaves the mobile header', async ({ page }) => {
    await page.goto('/');
    await page.locator('.sdmc-menu-toggle').click();
    await page.locator('.sdmc-mobile-contact a').last().focus();
    await page.keyboard.press('Tab');
    await expect(page.locator('#sdmc-mobile-panel')).toBeHidden();
    await expect(page.locator('body')).not.toHaveClass(/sdmc-menu-open/);
  });

  test('menu closes when the viewport reaches the desktop breakpoint', async ({ page }) => {
    await page.goto('/');
    await page.locator('.sdmc-menu-toggle').click();
    await expect(page.locator('#sdmc-mobile-panel')).toBeVisible();
    await page.setViewportSize({ width: 1024, height: 800 });
    await expect(page.locator('#sdmc-mobile-panel')).toBeHidden();
    await expect(page.locator('body')).not.toHaveClass(/sdmc-menu-open/);
  });

  test('client-side navigation closes the menu and leaves no duplicate listeners', async ({ page }) => {
    await page.goto('/about');
    await page.locator('.sdmc-menu-toggle').click();
    await expect(page.locator('body')).toHaveClass(/sdmc-menu-open/);
    await page.locator('#sdmc-mobile-panel a[href="/"]').click();
    await page.waitForURL('**/');
    await expect(page.locator('#sdmc-mobile-panel')).toBeHidden();
    await expect(page.locator('body')).not.toHaveClass(/sdmc-menu-open/);
    // Exactly one toggle per click and one close per Escape after the navigation.
    const toggle = page.locator('.sdmc-menu-toggle');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Escape');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(toggle).toBeFocused();
  });
});

test('without JavaScript the shell is complete and the mobile panel stays hidden', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 375, height: 800 } });
  const page = await ctx.newPage();
  await page.goto('/services');
  await expect(page.locator('#sdmc-mobile-panel')).toBeHidden();
  await expect(page.locator('h1#page-title')).toHaveText('Our Services');
  await expect(page.locator('footer .footer-menu a')).toHaveCount(11);
  await ctx.close();
});

test('JavaScript budget is recorded (N28)', async ({ page }, info) => {
  const sizes: number[] = [];
  page.on('response', async (r) => {
    if (/\/_next\/static\/.*\.js/.test(r.url())) sizes.push((await r.body()).length);
  });
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  const total = sizes.reduce((a, b) => a + b, 0);
  info.annotations.push({ type: 'js-bytes', description: `${sizes.length} files, ${total} bytes uncompressed` });
  console.warn(`JS budget: ${sizes.length} files, ${(total / 1024).toFixed(1)} KiB uncompressed`);
  expect(total).toBeGreaterThan(0);
});
