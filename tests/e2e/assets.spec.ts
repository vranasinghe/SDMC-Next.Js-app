import { expect, test } from '@playwright/test';
import { FONT_PRELOADS, FONT_STYLESHEET, STYLESHEETS } from '../../src/config/assets.ts';
import { ORIGIN } from './global-setup.ts';

// M2: the Next.js head loads the static site's assets unchanged.
test('stylesheets load in the original cascade order and all succeed', async ({ page }) => {
  const failed: string[] = [];
  page.on('response', (r) => { if (r.status() >= 400) failed.push(`${r.status()} ${r.url()}`); });
  await page.goto('/');
  const order = await page.evaluate(() => [...document.styleSheets].map((s) => (s.href ? new URL(s.href).pathname : 'inline')));
  expect(order).toEqual([FONT_STYLESHEET, ...STYLESHEETS]);
  expect(failed).toEqual([]);
});

test('self-hosted fonts load (Fira Sans headings, Rubik body) with no external font requests', async ({ page }) => {
  const external: string[] = [];
  page.on('request', (r) => { if (!r.url().startsWith(ORIGIN)) external.push(r.url()); });
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  const result = await page.evaluate(async () => {
    await Promise.all([document.fonts.load('700 16px "Fira Sans"'), document.fonts.load('400 16px Rubik'), document.fonts.load('16px bootstrap-icons')]);
    return {
      h1: getComputedStyle(document.querySelector('h1')!).fontFamily,
      body: getComputedStyle(document.body).fontFamily,
      loaded: [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/"/g, '')),
    };
  });
  expect(result.h1).toContain('Fira Sans');
  expect(result.body).toContain('Rubik');
  expect(result.loaded).toEqual(expect.arrayContaining(['Fira Sans', 'Rubik', 'bootstrap-icons']));
  expect(external).toEqual([]);
});

test('font preloads match the static site', async ({ page }) => {
  await page.goto('/');
  const preloads = await page.$$eval('link[rel="preload"][as="font"]', (ls) => [...new Set(ls.map((l) => new URL((l as HTMLLinkElement).href).pathname))]);
  expect(preloads).toEqual([...FONT_PRELOADS]);
});

test('design tokens are served with the original values', async ({ page }) => {
  await page.goto('/');
  const tokens = await page.evaluate(() => {
    const s = getComputedStyle(document.documentElement);
    return Object.fromEntries(['navy', 'navy-deep', 'blue', 'red', 'red-hover', 'gold', 'grey', 'white', 'text', 'text-muted', 'border']
      .map((k) => [k, s.getPropertyValue(`--sdmc-${k}`).trim()]));
  });
  expect(tokens).toEqual({
    navy: '#12316B', 'navy-deep': '#0B1F47', blue: '#1769C2', red: '#B82D32', 'red-hover': '#97242A', gold: '#C6A15B',
    grey: '#F5F7FA', white: '#FFFFFF', text: '#1E293B', 'text-muted': '#64748B', border: '#E2E8F0',
  });
});

test('inactive and legacy assets are not served', async ({ request }) => {
  expect((await request.get('/assets/css/sdmc-letterhead.css')).status()).toBe(404);
  expect((await request.get('/assets/js/sdmc.js')).status()).toBe(404);
});
