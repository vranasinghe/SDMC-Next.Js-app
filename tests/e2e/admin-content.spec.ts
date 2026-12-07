import fs from 'node:fs';
import { expect, test } from '@playwright/test';
import sharp from 'sharp';
import type { Browser, Cookie, Page } from '@playwright/test';

// Services, Industries, Consultants, Knowledge Centre and FAQ management on the production build. These tests only
// create drafts (never publish), so the public pages that other specs check stay unchanged.

let ownerCache: { email: string; password: string } | undefined;
const owner = () => (ownerCache ??= JSON.parse(fs.readFileSync('.data/e2e-owner.json', 'utf8')) as { email: string; password: string });

// One sign-in per worker: the session cookie is reused, so parallel tests do not queue for
// password hashing (sign-in itself is covered by admin.spec.ts).
let sessionCookies: Cookie[] | undefined;

async function signInOnce(browser: Browser, baseURL: string | undefined, client: string) {
  if (sessionCookies) return;
  const context = await browser.newContext({ baseURL, ignoreHTTPSErrors: true, extraHTTPHeaders: { 'x-e2e-client': client } });
  const page = await context.newPage();
  await page.goto('/admin/login?next=%2Fadmin');
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeEnabled();
  await page.getByLabel('E-mail address').fill(owner().email);
  await page.getByLabel('Password', { exact: true }).fill(owner().password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/admin$/, { timeout: 30_000 });
  sessionCookies = await context.cookies();
  await context.close();
}

async function signInTo(page: Page, path: string) {
  await page.context().addCookies(sessionCookies ?? []);
  await page.goto(path);
  await expect(page).toHaveURL((url) => url.pathname === path);
}

function watchCsp(page: Page): string[] {
  const violations: string[] = [];
  page.on('console', (m) => { if (/Content Security Policy/i.test(m.text())) violations.push(m.text()); });
  return violations;
}

test.describe('content management', () => {
  // Own rate-limit bucket: the sign-in lock-out tests in admin.spec.ts fill the shared one.
  test.beforeAll(async ({ browser }, info) => { await signInOnce(browser, info.project.use.baseURL, `content-worker-${info.workerIndex}`); });
  test.beforeEach(async ({ page }, info) => { await page.setExtraHTTPHeaders({ 'x-e2e-client': `content-${info.testId}` }); });

  test('the service list opens an editor showing what the website shows', async ({ page }) => {
    const csp = watchCsp(page);
    await signInTo(page, '/admin/services');
    await expect(page.getByRole('heading', { level: 1, name: 'Services' })).toBeVisible();
    const first = page.getByRole('table').getByRole('link').first();
    const title = (await first.textContent())!.trim();
    await first.click();
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
    const panel = page.getByRole('complementary', { name: 'Publication' });
    await expect(panel.getByText('All changes saved.')).toBeVisible();
    await expect(panel.getByRole('button', { name: 'Save draft' })).toBeDisabled();
    // Editing marks the form as unsaved and enables Save.
    await page.getByLabel('Short description').fill('Edited in a test, never saved.');
    await expect(panel.getByText('You have unsaved changes.')).toBeVisible();
    await expect(panel.getByRole('button', { name: 'Save draft' })).toBeEnabled();
    expect(csp).toEqual([]);
  });

  test('an industry is created as a draft, and publication explains what is missing', async ({ page }, info) => {
    await signInTo(page, '/admin/industries/new');
    const name = `Test sector ${info.project.name} ${Date.now()}`;
    await page.getByLabel('Industry name').fill(name);
    await page.getByRole('button', { name: 'From title' }).click();
    await page.getByLabel('Short description').fill('A short test description.');
    await page.getByRole('button', { name: 'Save draft' }).click();

    await expect(page).toHaveURL(/\/admin\/industries\/[^/]+\?created=1$/);
    await expect(page.getByRole('status').filter({ hasText: 'Industry created' })).toBeVisible();
    const panel = page.getByRole('complementary', { name: 'Publication' });
    await expect(panel.getByText('Draft', { exact: true })).toBeVisible();

    // No detailed description and no related service: the server refuses and names both fields.
    await panel.getByRole('button', { name: 'Publish' }).click();
    const alert = page.locator('#editor-notice');
    await expect(alert).toContainText('Not published');
    await expect(alert.getByRole('link', { name: /Detailed description/ })).toBeVisible();
    await expect(alert.getByRole('link', { name: /Related services/ })).toBeVisible();
    await expect(panel.getByText('Draft', { exact: true })).toBeVisible();

    // Archive (two-step confirmation), then it leaves the default list.
    await panel.getByRole('button', { name: 'Archive…' }).click();
    await panel.getByRole('group', { name: 'Confirm archive' }).getByRole('button', { name: 'Archive' }).click();
    await expect(page.locator('#editor-notice')).toContainText('Archived');
    // The notice appears before the editor's router.refresh() finishes; navigating during that
    // refresh made Firefox abort the load (NS_BINDING_ABORTED, intermittent in CI). The form is
    // aria-busy until the whole transition, refresh included, is done.
    await expect(page.locator('form[aria-busy="true"]')).toHaveCount(0);
    await page.goto('/admin/industries');
    await expect(page.getByRole('link', { name })).toHaveCount(0);
    await page.goto('/admin/industries?status=ARCHIVED');
    await expect(page.getByRole('link', { name })).toBeVisible();
  });

  test('a consultant draft keeps the verification warning and the internal note private', async ({ page }, info) => {
    await signInTo(page, '/admin/consultants/new');
    await expect(page.getByText('List only qualifications, memberships and experience that have been verified')).toBeVisible();
    const name = `Test Person ${info.project.name} ${Date.now()}`; // unique, so a CI retry does not collide with the first attempt
    await page.getByLabel('Name', { exact: true }).fill(name);
    await page.getByRole('button', { name: 'From title' }).click();
    await page.getByLabel('Designation').fill('Test designation');
    await page.getByRole('textbox', { name: /^Internal note/ }).fill('internal-only-marker');
    await page.getByRole('button', { name: 'Save draft' }).click();
    await expect(page).toHaveURL(/\/admin\/consultants\/[^/]+\?created=1$/);
    await expect(page.getByRole('textbox', { name: /^Internal note/ })).toHaveValue('internal-only-marker');

    const about = await page.request.get('/about');
    expect(await about.text()).not.toContain('internal-only-marker');
    expect(await about.text()).not.toContain(name);
  });

  test('service categories list and editor', async ({ page }) => {
    await signInTo(page, '/admin/services/categories');
    await expect(page.getByRole('link', { name: 'Categories' })).toHaveAttribute('aria-current', 'page');
    await page.getByRole('table').getByRole('link').first().click();
    await expect(page.getByRole('heading', { name: 'Delete this category' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Save changes' })).toBeDisabled();
  });

  test('an article draft is saved with body blocks, and publication needs review and approval', async ({ page }, info) => {
    await signInTo(page, '/admin/knowledge-centre/new');
    const title = `Test article ${info.project.name} ${Date.now()}`;
    await page.getByLabel('Title', { exact: true }).fill(title);
    await page.getByRole('button', { name: 'From title' }).click();
    await page.getByLabel('Category').selectOption({ index: 1 });
    await page.getByLabel('Excerpt').fill('A short test excerpt.');
    await page.getByRole('button', { name: 'Add heading' }).click();
    await expect(page.getByLabel('Block 1 heading text')).toBeFocused();
    await page.keyboard.type('A test heading');
    await page.getByRole('button', { name: 'Add paragraph' }).click();
    await page.getByLabel('Block 2 paragraph text').fill('Unsafe [link](javascript:alert(1)) text.');
    await page.getByRole('button', { name: 'Save draft' }).click();

    // The server rejects the unsafe link and names the block.
    const alert = page.locator('#editor-notice');
    await expect(alert).toContainText('Article body, item 2');
    await page.getByLabel('Block 2 paragraph text').fill('Safe [link](/services) text.');
    await page.getByRole('button', { name: 'Save draft' }).click();
    await expect(page).toHaveURL(/\/admin\/knowledge-centre\/[^/]+\?created=1$/);

    const panel = page.getByRole('complementary', { name: 'Publication' });
    await panel.getByRole('button', { name: 'Publish' }).click();
    await expect(alert).toContainText('Not published');
    await expect(alert.getByRole('link', { name: /Professional reviewer/ })).toBeVisible();
    await expect(alert.getByRole('link', { name: /Published date: Published date is required/ })).toBeVisible();
    await expect(alert.getByRole('link', { name: /Professional approval/ })).toBeVisible();
    await expect(panel.getByText('Draft', { exact: true })).toBeVisible();
    expect((await page.request.get('/knowledge-centre')).status()).toBe(200);
    expect(await (await page.request.get('/knowledge-centre')).text()).not.toContain(title);

    await panel.getByRole('button', { name: 'Archive…' }).click();
    await panel.getByRole('group', { name: 'Confirm archive' }).getByRole('button', { name: 'Archive' }).click();
    await expect(alert).toContainText('Archived');
  });

  test('article categories list and a category in use cannot be deleted', async ({ page }) => {
    await signInTo(page, '/admin/knowledge-centre/categories');
    await expect(page.getByRole('link', { name: 'Categories' })).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('heading', { level: 1, name: 'Knowledge Centre' })).toBeVisible();
    await page.getByRole('table').getByRole('link').first().click();
    await expect(page.getByRole('heading', { name: 'Delete this category' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Save changes' })).toBeDisabled();
  });

  test('an FAQ is created as a draft for a service page and stays off the website', async ({ page }, info) => {
    await signInTo(page, '/admin/faqs');
    await expect(page.getByRole('heading', { level: 2, name: /General \(homepage\)/ })).toBeVisible();
    await page.goto('/admin/faqs/new');
    const question = `Test question ${info.project.name} ${Date.now()}?`;
    await page.getByRole('textbox', { name: 'Question', exact: true }).fill(question);
    await page.getByRole('textbox', { name: 'Answer', exact: true }).fill('Call {{ contact.unknown }} for help.');
    await page.getByLabel('Shown on').selectOption({ index: 1 });
    await page.getByRole('button', { name: 'Save draft' }).click();
    // Unknown placeholders are refused.
    await expect(page.locator('#editor-notice')).toContainText('unknown {{ placeholder }}');
    await page.getByRole('textbox', { name: 'Answer', exact: true }).fill('Call {{ contact.telephone.display }} for help.');
    await page.getByRole('button', { name: 'Save draft' }).click();
    await expect(page).toHaveURL(/\/admin\/faqs\/[^/]+\?created=1$/);
    expect(await (await page.request.get('/')).text()).not.toContain(question);
    const panel = page.getByRole('complementary', { name: 'Publication' });
    await panel.getByRole('button', { name: 'Archive…' }).click();
    await panel.getByRole('group', { name: 'Confirm archive' }).getByRole('button', { name: 'Archive' }).click();
    await expect(page.locator('#editor-notice')).toContainText('Archived');
  });

  test('an image is uploaded, stays private, is chosen in an editor and is deleted', async ({ page, browser }, info) => {
    // A unique image per run, so the duplicate check never returns an older upload.
    const shade = Date.now() % 200;
    const png = await sharp({ create: { width: 640, height: 400, channels: 3, background: { r: shade, g: 90, b: 140 } } }).png().toBuffer();
    const filename = `e2e-${info.project.name}-${Date.now()}.png`;

    await signInTo(page, '/admin/media');
    await page.getByLabel('Image file').setInputFiles({ name: filename, mimeType: 'image/png', buffer: png });
    await page.getByLabel(/^Alternative text/).fill('A test image');
    await page.getByRole('button', { name: 'Upload', exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/media\/[^/]+\?uploaded=1$/, { timeout: 20_000 });
    await expect(page.getByRole('heading', { level: 1, name: filename })).toBeVisible();
    await expect(page.getByText('Admin only')).toBeVisible();

    // The file is served to the Owner, and is a 404 for everyone else.
    const src = (await page.locator('main img').first().getAttribute('src'))!;
    expect(src).toMatch(/^\/media\/[a-z0-9]+\/e2e-/);
    const own = await page.request.get(src);
    expect(own.status()).toBe(200);
    expect(own.headers()['content-type']).toBe('image/png');
    expect(own.headers()['cache-control']).toBe('private, no-store');
    const anonymous = await browser.newContext({ ignoreHTTPSErrors: true, baseURL: info.project.use.baseURL });
    expect((await anonymous.request.get(src)).status()).toBe(404);
    await anonymous.close();
    const detail = page.url();

    // A non-image is refused with a clear message.
    await page.goto('/admin/media');
    await page.getByLabel('Image file').setInputFiles({ name: 'notes.png', mimeType: 'image/png', buffer: Buffer.from('not an image') });
    await page.getByRole('button', { name: 'Upload', exact: true }).click();
    await expect(page.locator('#upload-error')).toContainText('not a readable image');

    // Chosen in a new industry (never saved): preview and alternative text come from the library.
    await page.goto('/admin/industries/new');
    await page.getByRole('button', { name: 'Choose from Media Library' }).click();
    const dialog = page.getByRole('dialog', { name: 'Choose an image' });
    await dialog.getByRole('searchbox').fill(filename);
    await dialog.getByRole('button', { name: 'Search' }).click();
    await dialog.getByRole('button', { name: filename }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('group', { name: 'Industry image' })).toContainText(filename);
    await expect(page.getByLabel('Alternative text', { exact: true })).toHaveValue('A test image');

    // Unused, so it can be deleted.
    await page.goto(detail);
    await page.getByLabel('I understand that the image is deleted permanently.').check();
    await page.getByRole('button', { name: 'Delete image' }).click();
    await expect(page).toHaveURL(/\/admin\/media\?deleted=1$/);
    expect((await page.request.get(src)).status()).toBe(404);
  });
  test('a draft is previewed privately and the revision history lists the live version', async ({ page, browser }) => {
    const csp = watchCsp(page);
    await signInTo(page, '/admin/services');
    await page.getByRole('table').getByRole('link').first().click();
    const panel = page.getByRole('complementary', { name: 'Publication' });
    const previewLink = page.getByRole('link', { name: /Preview draft/ });
    await expect(previewLink).toHaveAttribute('target', '_blank');
    const href = (await previewLink.getAttribute('href'))!;
    expect(href).toMatch(/^\/preview\/service\/[a-z0-9]+$/);

    await panel.getByText('Revision history').click();
    await expect(panel.getByText('On the website')).toBeVisible();

    const res = await page.goto(href);
    expect(res?.headers()['x-robots-tag']).toContain('noindex');
    expect(res?.headers()['cache-control']).toContain('no-store');
    await expect(page.getByRole('status').filter({ hasText: 'Visitors do not see this page' })).toBeVisible();

    // Signed out, the preview is not reachable.
    const anon = await browser.newContext({ baseURL: new URL(page.url()).origin, ignoreHTTPSErrors: true });
    const other = await anon.newPage();
    await other.goto(href);
    await expect(other).toHaveURL(/\/admin\/login/);
    await anon.close();
    expect(csp).toEqual([]);
  });

  test('the Activity Log filters entries', async ({ page }) => {
    await signInTo(page, '/admin/activity');
    await expect(page.getByRole('heading', { level: 1, name: 'Activity Log' })).toBeVisible();
    await expect(page.getByRole('list', { name: 'Activity entries' }).getByText('Signed in').first()).toBeVisible();
    await page.getByLabel('What happened').selectOption('LOGIN');
    await page.getByRole('button', { name: 'Filter' }).click();
    await expect(page).toHaveURL(/action=LOGIN/);
    await expect(page.getByText(/match the filters/)).toBeVisible();
    await page.getByLabel('What happened').selectOption('PASSWORD_CHANGE');
    await page.getByLabel('From').fill('2000-01-01');
    await page.getByLabel('To').fill('2000-01-02');
    await page.getByRole('button', { name: 'Filter' }).click();
    await expect(page.getByText('Nothing matches these filters')).toBeVisible();
    await page.getByRole('link', { name: 'Clear filters' }).click();
    await expect(page).toHaveURL(/\/admin\/activity$/);
  });
  test('My Account shows the profile and sessions, and checks a new password before sending it', async ({ page }) => {
    const csp = watchCsp(page);
    await signInTo(page, '/admin/account');
    await expect(page.getByRole('heading', { level: 1, name: 'My Account' })).toBeVisible();
    await expect(page.getByRole('main').getByRole('definition')).toHaveText(owner().email);
    await expect(page.getByRole('list', { name: 'Sessions' }).getByText('This browser')).toBeVisible();
    // A mismatch is refused before the current password is checked, so no sign-in attempt is used up.
    await page.getByLabel('Current password').fill('not-checked-in-this-test');
    await page.getByLabel('New password', { exact: true }).fill('copper-meadow-signal-58');
    await page.getByLabel('Repeat the new password').fill('copper-meadow-signal-59');
    await page.getByRole('button', { name: 'Change password' }).click();
    await expect(page.locator('#account-confirmPassword-error')).toHaveText('The two new passwords do not match.');
    await expect(page.getByLabel('Current password')).toHaveAttribute('autocomplete', 'current-password');
    expect(csp).toEqual([]);
  });
  test('every admin page fits phone, tablet and desktop widths without sideways scrolling', async ({ page }) => {
    test.setTimeout(90_000);
    const pages = ['/admin', '/admin/services', '/admin/services/new', '/admin/industries', '/admin/consultants', '/admin/knowledge-centre', '/admin/knowledge-centre/new', '/admin/faqs', '/admin/media', '/admin/activity', '/admin/account'];
    await signInTo(page, '/admin');
    for (const width of [375, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const path of pages) {
        await page.goto(path);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, `${path} at ${width}px`).toBeLessThanOrEqual(0);
      }
    }
  });
});
