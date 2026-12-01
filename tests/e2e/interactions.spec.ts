import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// M7: interactive behaviour of the client islands (staging build).

test.describe('services category filter', () => {
  test('revealed after hydration; clicking filters sections and announces the count', async ({ page }) => {
    await page.goto('/services');
    const group = page.locator('[data-sdmc-filter]');
    await expect(group).toBeVisible();
    await group.locator('[data-filter="consulting"]').click();
    await expect(group.locator('[data-filter="consulting"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(group.locator('[data-filter="all"]')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('section[data-category]:visible')).toHaveCount(1);
    await expect(page.locator('#consulting')).toBeVisible();
    await expect(page.locator('[data-sdmc-filter-status]')).toHaveText('Showing 3 services.');
    await group.locator('[data-filter="all"]').click();
    await expect(page.locator('section[data-category]:visible')).toHaveCount(6);
    await expect(page.locator('[data-sdmc-filter-status]')).toHaveText('Showing 11 services.');
  });

  test('#hash on load pre-selects the category without announcing it', async ({ page }) => {
    await page.goto('/services#erp');
    await expect(page.locator('[data-filter="erp"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('section[data-category]:visible')).toHaveCount(1);
    await expect(page.locator('[data-sdmc-filter-status]')).toHaveText('');
  });

  test('same-page dropdown/footer links (hashchange) switch the category and announce it', async ({ page }) => {
    await page.goto('/services');
    await page.locator('footer a[href="/services#training"]').click();
    await expect(page).toHaveURL(/\/services#training$/);
    await expect(page.locator('[data-filter="training"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('section[data-category]:visible')).toHaveCount(1);
    await expect(page.locator('[data-sdmc-filter-status]')).toHaveText('Showing 1 service.');
  });

  test('from another page, a category link opens /services with that category selected', async ({ page }) => {
    await page.goto('/about');
    await page.locator('.sdmc-expertise-list a[href="/services#tax"]').click();
    await page.waitForURL('**/services#tax');
    await expect(page.locator('[data-filter="tax"]')).toHaveAttribute('aria-pressed', 'true');
  });
});

test.describe('FAQ accordion', () => {
  for (const path of ['/', '/consultation', '/services/auditing']) {
    test(`${path}: one panel open at a time, keyboard operable`, async ({ page }) => {
      await page.goto(path);
      const buttons = page.locator('.sdmc-acc-btn');
      const panels = page.locator('.sdmc-acc-panel');
      await expect(panels.nth(0)).toBeVisible();
      await expect(panels.nth(1)).toBeHidden();
      await buttons.nth(1).focus();
      await page.keyboard.press('Enter');
      await expect(buttons.nth(1)).toHaveAttribute('aria-expanded', 'true');
      await expect(panels.nth(1)).toBeVisible();
      await expect(panels.nth(0)).toBeHidden();
      await page.keyboard.press('Space');
      await expect(panels.nth(1)).toBeHidden();
    });
  }
});

/** Records every non-GET request and every storage write on the page. */
async function privacyProbe(page: Page) {
  const sent: string[] = [];
  page.on('request', (r) => { if (r.method() !== 'GET') sent.push(`${r.method()} ${r.url()}`); });
  await page.addInitScript(() => {
    const w = window as unknown as { __storageWrites: string[] };
    w.__storageWrites = [];
    for (const s of [window.localStorage, window.sessionStorage]) {
      const orig = s.setItem.bind(s);
      s.setItem = (k: string, v: string) => { w.__storageWrites.push(k); orig(k, v); };
    }
  });
  return { sent, storageWrites: () => page.evaluate(() => (window as unknown as { __storageWrites: string[] }).__storageWrites) };
}

test.describe('consultation form — privacy and validation', () => {
  for (const path of ['/', '/consultation', '/contact']) {
    test(`${path}: invalid then valid synthetic submission sends NOTHING and stores nothing`, async ({ page }) => {
      const probe = await privacyProbe(page);
      await page.goto(path);
      const submit = page.locator('#consultation-form [data-sdmc-submit]');
      await expect(submit).toBeEnabled();

      await submit.click();
      const summary = page.locator('#cf-error-summary');
      await expect(summary).toBeVisible();
      await expect(summary).toBeFocused();
      await expect(summary.locator('li')).toHaveCount(5);
      await expect(page.locator('#consultation-form [aria-invalid="true"]')).toHaveCount(5);

      // Error summary links move focus to the field.
      await summary.locator('a[href="#cf-email"]').click();
      await expect(page.locator('#cf-email')).toBeFocused();

      // Synthetic test data only.
      await page.fill('#cf-name', 'Test Person');
      await page.fill('#cf-email', 'test.person@example.invalid');
      await page.fill('#cf-phone', '077 123 4567');
      await page.selectOption('#cf-service', 'tax-advisory');
      await page.check('#cf-privacy');
      await expect(page.locator('#consultation-form [aria-invalid="true"]')).toHaveCount(0);
      await submit.click();

      await expect(summary).toBeHidden();
      await expect(page.locator('#cf-status')).toContainText('Your request has not been sent.');
      await expect(page.locator('#cf-preview-notice')).toBeFocused();
      await expect(page.locator('#cf-preview-notice')).toHaveClass(/is-highlighted/);
      await expect(page.locator('#cf-status')).not.toContainText(/thank you|confirmed|success/i);
      await page.waitForTimeout(300);
      expect(probe.sent).toEqual([]);
      expect(await probe.storageWrites()).toEqual([]);
      expect(page.url()).not.toContain('?');
    });
  }

  test('past dates are rejected; while typing errors only clear', async ({ page }) => {
    await page.goto('/consultation');
    await page.locator('#consultation-form [data-sdmc-submit]').click();
    await page.fill('#cf-date', '2000-01-01');
    await page.locator('#consultation-form [data-sdmc-submit]').click();
    await expect(page.locator('#cf-date-error')).toHaveText('Please choose today or a future date.');
    // A field that was valid at the last submit does not turn red while typing an invalid value.
    await page.fill('#cf-company', 'x');
    await expect(page.locator('#cf-company')).toHaveAttribute('aria-invalid', 'false');
    await page.fill('#cf-name', 'Ann');
    await expect(page.locator('#cf-name')).toHaveAttribute('aria-invalid', 'false');
    await expect(page.locator('#cf-name-error')).toHaveText('');
  });
});

test.describe('scroll reveal', () => {
  test('below-the-fold blocks are pending (opacity only, still focusable) and reveal on scroll', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/');
    const pending = page.locator('.wow.sdmc-reveal-pending');
    // M10: wait for hydration (count() samples once; under load WebKit had not hydrated yet).
    await expect.poll(() => pending.count()).toBeGreaterThan(0);
    // Nothing that starts on screen at load is deferred (the rule, independent of viewport height).
    const onScreenPending = await page.evaluate(() => [...document.querySelectorAll('.wow.sdmc-reveal-pending')]
      .filter((el) => el.getBoundingClientRect().top < window.innerHeight).length);
    expect(onScreenPending).toBe(0);
    // Pin one specific block (a class-based locator would move on to the next pending block once revealed).
    await page.evaluate(() => document.querySelector('.wow.sdmc-reveal-pending')?.setAttribute('data-test-reveal', ''));
    const block = page.locator('[data-test-reveal]');
    await block.scrollIntoViewIfNeeded();
    await expect(block).toHaveClass(/animated/);
    await expect(block).not.toHaveClass(/sdmc-reveal-pending/);
  });

  test('keyboard focus inside a pending block reveals it immediately', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/');
    const link = page.locator('.sdmc-service-card.sdmc-reveal-pending a').first();
    await link.focus();
    await expect(page.locator('.sdmc-service-card:has(a:focus)')).not.toHaveClass(/sdmc-reveal-pending/);
  });

  test('reduced motion: nothing is deferred or animated', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(page.locator('.sdmc-reveal-pending')).toHaveCount(0);
    await expect(page.locator('.wow.animated')).toHaveCount(0);
  });
});

test('after client-side navigation the islands work once (no duplicate listeners)', async ({ page }) => {
  await page.goto('/services/auditing');
  await page.locator('.sdmc-service-menu a[href="/services/erp-consulting"]').click();
  await page.waitForURL('**/services/erp-consulting');
  const btn = page.locator('.sdmc-acc-btn').nth(1);
  await btn.click();
  await expect(btn).toHaveAttribute('aria-expanded', 'true'); // a duplicated handler would toggle twice
  await page.locator('.sdmc-crumbs a[href="/"]').click();
  await page.waitForURL(/\/$/);
  await page.locator('#consultation-form [data-sdmc-submit]').click();
  await expect(page.locator('#cf-error-summary li')).toHaveCount(5);
});
