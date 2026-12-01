import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import photography from '../../site/src/config/photography.json';
import { describe, expect, it } from 'vitest';
import { EXCLUDED_FILES, expectedPublicAssets, FONT_PRELOADS, FONT_STYLESHEET, GENERATED_TOKENS, STYLESHEETS } from '../../src/config/assets.ts';
import { SDMC_ROOT } from '../../src/config/load.ts';

// The Next.js head must load exactly what sdmc/src/partials/head.html loads, in the same order.
const headHtml = fs.readFileSync(path.join(SDMC_ROOT, 'src', 'partials', 'head.html'), 'utf8');
const linked = (rel: string) => [...headHtml.matchAll(new RegExp(`<link rel="${rel}" href="\\{\\{ root \\}\\}([^"]+)"`, 'g'))].map((m) => `/${m[1]}`);

describe('asset delivery matches the static site', () => {
  it('every configured responsive image has exact real dimensions and byte size', async () => {
    const served = expectedPublicAssets();
    for (const photo of Object.values(photography.assets)) {
      for (const variant of [...photo.sources, ...(photo.mobile ? [photo.mobile] : [])]) {
        const source = path.join(SDMC_ROOT, 'src', variant.path);
        const metadata = await sharp(source).metadata();
        expect([metadata.width, metadata.height, fs.statSync(source).size]).toEqual([variant.width, variant.height, variant.bytes]);
        expect(served.has(variant.path.replace(/^assets\//, ''))).toBe(true);
      }
    }
  });
  it('stylesheets: same files in the same cascade order as head.html', () => {
    expect([FONT_STYLESHEET, ...STYLESHEETS]).toEqual(linked('stylesheet'));
  });

  it('font preloads: same files as head.html', () => {
    expect([...FONT_PRELOADS]).toEqual(linked('preload').filter((h) => h.endsWith('.woff2')));
  });

  it('serves css, fonts, the brand logo and only configured photography', () => {
    const files = [...expectedPublicAssets().keys()];
    expect(files).toContain('vendor/bootstrap/bootstrap.min.css');
    expect(files).toContain(GENERATED_TOKENS);
    expect(files.some((f) => f.startsWith('fonts/') && f.endsWith('.woff2'))).toBe(true);
    expect(files.some((f) => f.startsWith('images/sdmc/'))).toBe(true);
    expect(files.filter(f => f.startsWith('images/')).every(f => f.startsWith('images/sdmc/') || f === 'images/brand/sdmc-logo.png')).toBe(true);
  });

  it('never serves the orphan letterhead stylesheet or the legacy sdmc.js', () => {
    const files = new Set(expectedPublicAssets().keys());
    for (const f of EXCLUDED_FILES) expect(files.has(f)).toBe(false);
    expect([...files].some((f) => f.startsWith('js/'))).toBe(false);
  });

  it('every linked stylesheet will be served', () => {
    const files = new Set(expectedPublicAssets().keys());
    for (const href of [FONT_STYLESHEET, ...STYLESHEETS]) expect(files.has(href.replace(/^\/assets\//, ''))).toBe(true);
  });
});
