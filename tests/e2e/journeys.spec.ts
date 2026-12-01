import { spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import https from 'node:https';
import path from 'node:path';
import { expect, request as playwrightRequest, test } from '@playwright/test';
import type { APIRequestContext, BrowserContext, Page, Request } from '@playwright/test';
import sharp from 'sharp';
import { allPages } from '../../src/config/index.ts';
import { parseEnv } from '../../src/lib/env.ts';
import { sitemapXml } from '../../src/lib/seo/crawlFiles.ts';
import { createDb } from '../../src/server/db/client.ts';
import { loadPublishedContent } from '../../src/server/publishing/public-content.ts';
import { testDatabaseUrl } from '../helpers/test-database.ts';

// Acceptance journeys 1–20 (brief §26), run in order in ONE signed-in browser on the production
// build. They publish content, so they run in their own Playwright project AFTER the main suite
// (playwright.config.ts: project "journeys" depends on "edge"); the next run re-seeds the database.
// Every value is synthetic test data.

test.describe.configure({ mode: 'serial', timeout: 60_000 });

const db = createDb(testDatabaseUrl());
const RUN = Date.now().toString(36);
const owner = JSON.parse(fs.readFileSync('.data/e2e-owner.json', 'utf8')) as { email: string; password: string };

const SERVICE = { title: `Journey Service ${RUN}`, slug: `journey-service-${RUN}` };
const ARTICLE = { title: `Journey Article ${RUN}`, slug: `journey-article-${RUN}` };
const CONSULTANT = `Journey Consultant ${RUN}`;
const INDUSTRY_TEXT = `Journey industry summary ${RUN}.`;
const FAQ_TEXT = `Journey FAQ answer ${RUN}.`;
// The service page shows the introduction paragraphs, so they mark which version is live.
const SUMMARY = `Short description ${RUN} for the journey service.`;
const INTRO_V1 = `First introduction ${RUN} for the journey service.`;
const INTRO_V3 = `Revision three introduction ${RUN}.`;

let context: BrowserContext;
let page: Page;
let serviceId = '';
const consoleErrors: string[] = [];
const failedRequests: string[] = [];

const panel = () => page.getByRole('complementary', { name: 'Publication' });
const notice = () => page.locator('#editor-notice');
const publish = async () => {
  await panel().getByRole('button', { name: /^Publish( changes)?$/ }).click();
  await expect(notice()).toContainText('Published');
};
const anonymous = () => playwrightRequest.newContext({ baseURL: test.info().project.use.baseURL, ignoreHTTPSErrors: true });
async function publicText(path: string, api?: APIRequestContext) {
  const ctx = api ?? (await anonymous());
  const res = await ctx.get(path);
  const body = await res.text();
  if (!api) await ctx.dispose();
  return { status: res.status(), body };
}

test.beforeAll(async ({ browser }, info) => {
  context = await browser.newContext({ baseURL: info.project.use.baseURL, ignoreHTTPSErrors: true, extraHTTPHeaders: { 'x-e2e-client': `journeys-${RUN}` } });
  page = await context.newPage();
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  page.on('requestfailed', (r) => failedRequests.push(`${r.method()} ${r.url()} ${r.failure()?.errorText ?? ''}`));
});

test.afterAll(async () => {
  await context?.close();
  await db.$disconnect();
});

test('J1 the administrator signs in', async () => {
  await page.goto('/admin/login');
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeEnabled();
  await page.getByLabel('E-mail address').fill(owner.email);
  await page.getByLabel('Password', { exact: true }).fill(owner.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/admin$/, { timeout: 30_000 });
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('J2 a visitor cannot reach administrative pages, previews or private images', async () => {
  const api = await anonymous();
  for (const p of ['/admin', '/admin/services', '/admin/activity', '/admin/account', '/preview/service/anything']) {
    const res = await api.get(p, { maxRedirects: 0 });
    expect(res.status(), p).toBe(307);
    expect(res.headers().location, p).toMatch(/\/admin\/login/);
  }
  const media = await db.mediaAsset.findFirst({ select: { id: true } });
  if (media) expect((await api.get(`/media/${media.id}/x.jpg`)).status()).toBe(404);
  await api.dispose();
});

test('J3 the dashboard shows the real database counts', async () => {
  await page.goto('/admin');
  const rows = { Services: db.service, Industries: db.industry, Consultants: db.consultant, FAQs: db.faq } as const;
  for (const [label, model] of Object.entries(rows)) {
    const row = page.getByRole('row').filter({ has: page.getByRole('link', { name: `Manage ${label}` }) });
    const live = await (model as typeof db.service).count({ where: { status: 'PUBLISHED' } });
    const draft = await (model as typeof db.service).count({ where: { status: 'DRAFT' } });
    await expect(row.locator('[data-label="Live"]'), label).toHaveText(String(live));
    await expect(row.locator('[data-label="Draft"]'), label).toHaveText(String(draft));
  }
});

test('J4 the administrator adds a service as a draft', async () => {
  await page.goto('/admin/services/new');
  await page.getByLabel('Service title').fill(SERVICE.title);
  await page.getByRole('button', { name: 'From title' }).click();
  await page.getByLabel('Short description').fill(SUMMARY);
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page).toHaveURL(/\/admin\/services\/[^/?]+\?created=1$/);
  serviceId = new URL(page.url()).pathname.split('/').pop()!;
  expect((await db.service.findUniqueOrThrow({ where: { id: serviceId } })).status).toBe('DRAFT');
});

test('J5 the draft service is not public', async () => {
  expect((await publicText(`/services/${SERVICE.slug}`)).status).toBe(404);
  expect((await publicText('/services')).body).not.toContain(SERVICE.title);
});

test('J6 publishing the service creates its public page without a rebuild', async () => {
  // Empty list rows are dropped when a draft is saved, so they are added again here.
  for (const [add, first] of [['Add paragraph', 'Paragraph 1'], ['Add audience', 'Audience 1'], ['Add benefit', 'Benefit 1']] as const) {
    if ((await page.getByRole('textbox', { name: first, exact: true }).count()) === 0) await page.getByRole('button', { name: add }).click();
  }
  await page.getByRole('textbox', { name: 'Paragraph 1', exact: true }).fill(INTRO_V1);
  for (let i = 1; i <= 4; i++) {
    await page.getByRole('textbox', { name: `Item ${i} title`, exact: true }).fill(`Scope ${i}`);
    await page.getByRole('textbox', { name: `Item ${i} text`, exact: true }).fill(`What scope item ${i} covers.`);
  }
  await page.getByRole('textbox', { name: 'Audience 1', exact: true }).fill('Small companies');
  await page.getByRole('textbox', { name: 'Benefit 1', exact: true }).fill('Fewer surprises at year end');
  await page.getByLabel('SEO page title').fill(`${SERVICE.title} | SDMC`);
  await page.getByLabel('Meta description').fill('A synthetic service created by the acceptance journeys to prove publication works.');
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(notice()).toContainText('Draft saved');
  await publish();
  const res = await publicText(`/services/${SERVICE.slug}`);
  expect(res.status).toBe(200);
  expect(res.body).toContain(SERVICE.title);
  expect(res.body).toContain(INTRO_V1);
  expect((await publicText('/services')).body).toContain(SERVICE.title);
});

test('J7 editing an industry updates the Industries page after publication', async () => {
  await page.goto('/admin/industries');
  await page.getByRole('table').getByRole('link').first().click();
  await page.getByLabel('Short description').fill(INDUSTRY_TEXT);
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(notice()).toContainText('Draft saved');
  expect((await publicText('/industries')).body).not.toContain(INDUSTRY_TEXT);
  await publish();
  expect((await publicText('/industries')).body).toContain(INDUSTRY_TEXT);
});

test('J8 adding a consultant updates the public consultant section', async () => {
  await page.goto('/admin/consultants/new');
  await page.getByLabel('Name', { exact: true }).fill(CONSULTANT);
  await page.getByRole('button', { name: 'From title' }).click();
  await page.getByLabel('Designation').fill('Journey Designation');
  await page.getByLabel('Initials').fill('JC');
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page).toHaveURL(/\?created=1$/);
  expect((await publicText('/about')).body).not.toContain(CONSULTANT);
  await publish();
  expect((await publicText('/about')).body).toContain(CONSULTANT);
});

test('J9 creating and publishing an article updates the Knowledge Centre', async () => {
  await page.goto('/admin/knowledge-centre/new');
  await page.getByLabel('Title', { exact: true }).fill(ARTICLE.title);
  await page.getByRole('button', { name: 'From title' }).click();
  await page.getByLabel('Category').selectOption({ index: 1 });
  await page.getByLabel('Excerpt').fill(`Excerpt with the keyword zebracrossing${RUN}.`);
  await page.getByRole('button', { name: 'Add paragraph' }).click();
  await page.getByLabel('Block 1 paragraph text').fill('The body of the journey article.');
  await page.getByLabel('Professional reviewer').fill('Reviewed by a Chartered Accountant');
  await page.getByLabel('Published date').fill('2026-12-01');
  await page.getByLabel('Reviewed date').fill('2026-12-01');
  await page.getByLabel('A qualified professional has reviewed this article and approved it for publication.').check();
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page).toHaveURL(/\?created=1$/);
  expect((await publicText(`/articles/${ARTICLE.slug}`)).status).toBe(404);
  await publish();
  expect((await publicText(`/articles/${ARTICLE.slug}`)).status).toBe(200);
  expect((await publicText('/knowledge-centre')).body).toContain(ARTICLE.title);
});

test('J10 the published article is found by the public search', async ({ browser }) => {
  const visitor = await browser.newPage({ ignoreHTTPSErrors: true });
  await visitor.goto('/knowledge-centre');
  await visitor.getByLabel('Search articles').fill(`zebracrossing${RUN}`);
  await expect(visitor.getByRole('link', { name: ARTICLE.title }).first()).toBeVisible();
  await expect(visitor.locator('.sdmc-article-card:visible')).toHaveCount(1);
  await visitor.close();
});

test('J11 updating an FAQ changes the public FAQ section', async () => {
  await page.goto('/admin/faqs');
  const general = page.getByRole('heading', { level: 2, name: /General \(homepage\)/ }).locator('xpath=ancestor::section[1]');
  await general.getByRole('link').first().click();
  await page.getByRole('textbox', { name: 'Answer', exact: true }).fill(FAQ_TEXT);
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(notice()).toContainText('Draft saved');
  expect((await publicText('/')).body).not.toContain(FAQ_TEXT);
  await publish();
  expect((await publicText('/')).body).toContain(FAQ_TEXT);
});

test('J12 an uploaded photograph is chosen and appears on the published page', async () => {
  const png = await sharp({ create: { width: 800, height: 500, channels: 3, background: { r: 30, g: 120, b: 90 } } }).png().toBuffer();
  const filename = `journey-${RUN}.png`;
  await page.goto('/admin/media');
  await page.getByLabel('Image file').setInputFiles({ name: filename, mimeType: 'image/png', buffer: png });
  await page.getByLabel(/^Alternative text/).fill('Journey photograph');
  await page.getByRole('button', { name: 'Upload', exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/media\/[^/]+\?uploaded=1$/, { timeout: 20_000 });

  await page.goto(`/admin/services/${serviceId}`);
  await page.getByRole('button', { name: 'Choose from Media Library' }).click();
  const dialog = page.getByRole('dialog', { name: 'Choose an image' });
  await dialog.getByRole('searchbox').fill(filename);
  await dialog.getByRole('button', { name: 'Search' }).click();
  await dialog.getByRole('button', { name: filename }).click();
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(notice()).toContainText('Draft saved');
  await publish();

  const api = await anonymous();
  const html = (await publicText(`/services/${SERVICE.slug}`, api)).body;
  const src = html.match(/\/media\/[a-z0-9]+\/[^"' ?]+/)?.[0];
  expect(src, 'the service page uses the uploaded image').toBeTruthy();
  const img = await api.get(src!);
  expect(img.status()).toBe(200);
  expect(img.headers()['content-type']).toBe('image/png');
  await api.dispose();
});

test('J13 saving a draft does not replace the published content', async () => {
  await page.goto(`/admin/services/${serviceId}`);
  await page.getByRole('textbox', { name: 'Paragraph 1', exact: true }).fill(INTRO_V3);
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(notice()).toContainText('Draft saved');
  const res = (await publicText(`/services/${SERVICE.slug}`)).body;
  expect(res).toContain(INTRO_V1);
  expect(res).not.toContain(INTRO_V3);
});

test('J14 restoring a previous revision updates the public website', async () => {
  await publish(); // revision 3: the new summary, with the image
  expect((await publicText(`/services/${SERVICE.slug}`)).body).toContain(INTRO_V3);

  await page.reload();
  await panel().getByText('Revision history').click();
  const first = panel().getByRole('listitem').filter({ hasText: 'Revision 1' });
  await first.getByRole('button', { name: 'Restore this version…' }).click();
  await panel().getByRole('group', { name: 'Confirm restoring revision 1' }).getByRole('button', { name: 'Restore' }).click();
  await expect(page).toHaveURL(/\?restored=4$/);
  await expect(page.getByRole('status').filter({ hasText: 'Earlier version restored' })).toBeVisible();
  const body = (await publicText(`/services/${SERVICE.slug}`)).body;
  expect(body).toContain(INTRO_V1);
  expect(body).not.toContain(INTRO_V3);
  expect(body).not.toMatch(/\/media\/[a-z0-9]+\//); // revision 1 had no image
});

test('J15 the Activity Log records the real changes', async () => {
  await page.goto('/admin/activity?action=PUBLISH');
  const entries = page.getByRole('list', { name: 'Activity entries' });
  for (const label of [SERVICE.title, ARTICLE.title, CONSULTANT]) await expect(entries.getByText(label).first(), label).toBeVisible();
  await page.goto('/admin/activity?action=RESTORE_REVISION');
  await expect(entries.getByText(SERVICE.title).first()).toBeVisible();
  await page.goto('/admin/activity?action=UPLOAD');
  await expect(entries.getByText(`journey-${RUN}.png`).first()).toBeVisible();
});

test('J16 mutation requests without a session, or from another site, are rejected', async () => {
  await page.goto(`/admin/services/${serviceId}`);
  const marker = `Changed by a forged request ${RUN}`;
  await page.getByLabel('Short description').fill(`Captured ${RUN}`);
  const captured = page.waitForRequest((r: Request) => r.method() === 'POST' && Boolean(r.headers()['next-action']));
  await page.getByRole('button', { name: 'Save draft' }).click();
  const original = await captured;
  await expect(notice()).toContainText('Draft saved');
  const body = original.postData()!.replace(`Captured ${RUN}`, marker);
  const version = (await db.service.findUniqueOrThrow({ where: { id: serviceId } })).version;
  const replayBody = body.replace(new RegExp(`"${serviceId}",\\d+`), `"${serviceId}",${version}`);
  const headers = { 'next-action': original.headers()['next-action']!, 'content-type': original.headers()['content-type']!, accept: 'text/x-component' };

  // No session cookie: the Server Action refuses before touching the database.
  const anon = await anonymous();
  await anon.post(original.url(), { headers: { ...headers, origin: new URL(original.url()).origin }, data: replayBody, maxRedirects: 0 });
  await anon.dispose();
  // A valid session but another site's Origin: Next.js rejects the action (CSRF).
  const cross = await context.request.post(original.url(), { headers: { ...headers, origin: 'https://attacker.example' }, data: replayBody, maxRedirects: 0 });
  expect(cross.status()).toBeGreaterThanOrEqual(400);
  expect((await db.service.findUniqueOrThrow({ where: { id: serviceId } })).summary).not.toContain(marker);

  // Control: the same request from the signed-in browser's own origin does work, so the
  // refusals above are the authorisation checks and not a malformed replay.
  const own = await context.request.post(original.url(), { headers: { ...headers, origin: new URL(original.url()).origin }, data: replayBody });
  expect(own.ok()).toBe(true);
  expect((await db.service.findUniqueOrThrow({ where: { id: serviceId } })).summary).toBe(marker);
});

test('J17 malicious or unsupported uploads are rejected', async () => {
  const count = await db.mediaAsset.count();
  const attempts: Array<{ name: string; mimeType: string; buffer: Buffer; message: RegExp }> = [
    { name: 'script.png', mimeType: 'image/png', buffer: Buffer.from('<script>alert(1)</script>'), message: /not a readable image/ },
    { name: 'vector.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>'), message: /JPEG, PNG (and|or) WebP/ },
    { name: 'animation.gif', mimeType: 'image/gif', buffer: await sharp({ create: { width: 64, height: 64, channels: 3, background: '#888' } }).gif().toBuffer(), message: /JPEG, PNG and WebP/ },
    { name: 'huge.png', mimeType: 'image/png', buffer: Buffer.alloc(10 * 1024 * 1024 + 10, 1), message: /10 MB/ },
  ];
  for (const a of attempts) {
    await page.goto('/admin/media');
    await page.getByLabel('Image file').setInputFiles({ name: a.name, mimeType: a.mimeType, buffer: a.buffer });
    await page.getByRole('button', { name: 'Upload', exact: true }).click();
    await expect(page.locator('#upload-error'), a.name).toContainText(a.message, { timeout: 20_000 });
  }
  expect(await db.mediaAsset.count()).toBe(count);
});

test('J18 content survives a restart: a freshly started server shows it', async () => {
  // A second server process on the same database. It has never held this run's content in memory.
  const server = await startServer(3110);
  const fresh = await playwrightRequest.newContext({ baseURL: 'https://127.0.0.1:3110', ignoreHTTPSErrors: true });
  try {
    const service = await fresh.get(`/services/${SERVICE.slug}`);
    expect(service.status()).toBe(200);
    expect(await service.text()).toContain(INTRO_V1);
    expect(await (await fresh.get('/about')).text()).toContain(CONSULTANT);
    expect(await (await fresh.get('/knowledge-centre')).text()).toContain(ARTICLE.title);
  } finally {
    await fresh.dispose();
    await stopServer(server);
  }
});

test('J19 unpublishing an article removes public access and sitemap inclusion', async () => {
  // The test build is a staging build, which serves no sitemap (404). The production sitemap is
  // computed here from the same database with the code that serves /sitemap.xml in production.
  const sitemap = async () => {
    const c = await loadPublishedContent(db, parseEnv({ SDMC_ENV: 'production' }));
    return sitemapXml(c.config.site.domain, allPages(c));
  };
  expect(await sitemap()).toContain(`/articles/${ARTICLE.slug}`);

  await page.goto('/admin/knowledge-centre');
  await page.getByRole('link', { name: ARTICLE.title }).click();
  await panel().getByRole('button', { name: 'Unpublish…' }).click();
  await panel().getByRole('group', { name: 'Confirm unpublish' }).getByRole('button', { name: 'Unpublish' }).click();
  await expect(notice()).toContainText('Removed from the website');

  expect((await publicText(`/articles/${ARTICLE.slug}`)).status).toBe(404);
  expect((await publicText('/knowledge-centre')).body).not.toContain(ARTICLE.title);
  expect(await sitemap()).not.toContain(`/articles/${ARTICLE.slug}`);
  expect((await publicText('/sitemap.xml')).status).toBe(404); // staging: no sitemap at all
});

test('J20 public navigation, SEO and consultation privacy are intact', async ({ browser }) => {
  const visitor = await browser.newPage({ ignoreHTTPSErrors: true });
  const sent: string[] = [];
  visitor.on('request', (r) => { if (r.method() !== 'GET') sent.push(`${r.method()} ${r.url()}`); });
  await visitor.goto('/');
  const links = await visitor.locator('header nav a[href^="/"]').evaluateAll((as) => [...new Set(as.map((a) => a.getAttribute('href')!))]);
  expect(links.length).toBeGreaterThan(3);
  for (const href of links) expect((await visitor.request.get(href)).status(), href).toBe(200);
  await expect(visitor.locator('link[rel="canonical"]')).toHaveCount(1);
  expect(await visitor.locator('meta[name="description"]').getAttribute('content')).toBeTruthy();
  expect(await visitor.locator('meta[name="robots"]').getAttribute('content')).toContain('noindex'); // staging stays noindex

  await visitor.goto('/consultation');
  await visitor.fill('#cf-name', 'Test Person');
  await visitor.fill('#cf-email', 'test.person@example.invalid');
  await visitor.fill('#cf-phone', '077 123 4567');
  await visitor.selectOption('#cf-service', 'tax-advisory');
  await visitor.check('#cf-privacy');
  await visitor.locator('#consultation-form [data-sdmc-submit]').click();
  await expect(visitor.locator('#cf-status')).toContainText('Your request has not been sent.');
  await visitor.waitForTimeout(300);
  expect(sent).toEqual([]);
  await visitor.close();
});

test('the journeys produced no console errors or failed requests in the admin browser', () => {
  expect(consoleErrors).toEqual([]);
  expect(failedRequests.filter((r) => !/net::ERR_ABORTED/.test(r))).toEqual([]);
});

// ----------------------------------------------------------------------------- second server

async function startServer(port: number): Promise<ChildProcess> {
  const child = spawn(process.execPath, [path.join(process.cwd(), 'scripts', 'serve.ts'), `--port=${port}`, '--https'], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      DATABASE_URL: testDatabaseUrl(),
      BETTER_AUTH_SECRET: crypto.randomBytes(32).toString('base64url'),
      BETTER_AUTH_URL: `https://127.0.0.1:${port}`,
      MEDIA_STORAGE: 'fs',
      MEDIA_STORAGE_DIR: path.join(process.cwd(), '.data', 'e2e-media'),
    },
    stdio: ['ignore', 'ignore', 'inherit'],
    shell: false,
  });
  const deadline = Date.now() + 60_000;
  for (;;) {
    if (child.exitCode !== null) throw new Error(`the second server exited with code ${child.exitCode}`);
    if (Date.now() > deadline) { child.kill(); throw new Error('the second server did not start within 60 s'); }
    const up = await new Promise<boolean>((resolve) => {
      const req = https.get(`https://127.0.0.1:${port}/`, { rejectUnauthorized: false, timeout: 1_000 }, (res) => { res.resume(); resolve(true); });
      req.on('timeout', () => { req.destroy(); resolve(false); });
      req.on('error', () => resolve(false));
    });
    if (up) return child;
    await new Promise((r) => setTimeout(r, 250));
  }
}

async function stopServer(child: ChildProcess) {
  if (child.exitCode !== null) return;
  const exited = new Promise((r) => child.once('exit', r));
  child.kill();
  await Promise.race([exited, new Promise((r) => setTimeout(r, 5_000))]);
}
