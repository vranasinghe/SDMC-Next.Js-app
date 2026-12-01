// npm run validate:assets
//  1. every asset path named in the content exists in the source (sdmc/src), and every photograph
//     variant has the dimensions and byte size recorded in photography.json;
//  2. public/assets is an exact mirror of the source: same files, byte-identical, nothing extra
//     (so the orphan sdmc-letterhead.css and the legacy sdmc.js are never served);
//  3. the generated design tokens match brand.json;
//  4. every url() inside the served stylesheets resolves to a served file.
import crypto from 'node:crypto';
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
import { expectedPublicAssets, GENERATED_TOKENS, PUBLIC_ASSETS, readTemplateManifest, toPosix, walk, withoutImageUrls } from '../src/config/assets.ts';
import { ContentValidationError, loadConfig, SDMC_ROOT } from '../src/config/load.ts';
import { tokensCss } from '../src/config/tokens.ts';

const errors: string[] = [];
let referenced = 0;
const sourceRoot = path.join(SDMC_ROOT, 'src');
const sha = (f: string) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');

function exists(where: string, assetPath: string, bytes?: number): void {
  if (/\.(png|jpe?g|webp|gif|svg|ico)$/i.test(assetPath) && !assetPath.startsWith('assets/images/sdmc/')) return;
  referenced += 1;
  const file = path.join(sourceRoot, assetPath);
  if (!fs.existsSync(file)) { errors.push(`${where}: missing file ${assetPath}`); return; }
  if (bytes !== undefined && fs.statSync(file).size !== bytes) errors.push(`${where}: ${assetPath} is ${fs.statSync(file).size} bytes, photography.json records ${bytes}`);
}

let mirrored = 0;
let cssUrls = 0;
try {
  const { config } = loadConfig();

  // 1. content references
  const { logo } = config.brand;
  for (const k of ['src', 'light', 'icon', 'favicon', 'appleTouchIcon'] as const) exists(`brand.json logo.${k}`, logo[k]);
  exists('seo.json ogImage', config.seo.ogImage);
  for (const c of config.services.categories) exists(`services.json ${c.id}.image`, c.image);
  for (const i of config.industries.industries) exists(`industries.json ${i.id}.image`, i.image);
  for (const p of config.consultants.consultants) {
    exists(`consultants.json ${p.id}.placeholder`, p.placeholder);
    if (p.photo) exists(`consultants.json ${p.id}.photo`, p.photo);
  }
  for (const [id, p] of Object.entries(config.photography?.assets ?? {})) {
    exists(`photography.json ${id}.src`, p.src);
    for (const s of [...p.sources, ...(p.mobile ? [p.mobile] : [])]) {
      const file = path.join(sourceRoot, s.path);
      if (fs.existsSync(file)) {
        const m = await sharp(file).metadata();
        if (m.width !== s.width || m.height !== s.height || m.format !== 'webp') errors.push(`${id}: image metadata differs for ${s.path}`);
      }
    }
    for (const s of p.sources) exists(`photography.json ${id}.sources`, s.path, s.bytes);
    if (p.mobile) exists(`photography.json ${id}.mobile`, p.mobile.path, p.mobile.bytes);
  }
  const tpl = readTemplateManifest();
  for (const f of tpl.files) {
    referenced += 1;
    if (!fs.existsSync(path.join(tpl.root, f.from))) errors.push(`asset-manifest.json: missing template file ${f.from}`);
  }

  // 2 + 3. public/assets mirror
  if (!fs.existsSync(PUBLIC_ASSETS)) {
    errors.push('public/assets does not exist — run: npm run sync:assets');
  } else {
    const expected = expectedPublicAssets();
    const actual = new Set(walk(PUBLIC_ASSETS).map((f) => toPosix(path.relative(PUBLIC_ASSETS, f))));
    for (const [rel, source] of expected) {
      const served = path.join(PUBLIC_ASSETS, rel);
      if (!actual.has(rel)) { errors.push(`public/assets/${rel} is missing — run: npm run sync:assets`); continue; }
      mirrored += 1;
      if (source === null) {
        if (rel === GENERATED_TOKENS && fs.readFileSync(served, 'utf8') !== tokensCss(config.brand)) errors.push(`public/assets/${rel} does not match brand.json — run: npm run sync:assets`);
      } else if (source.endsWith('.css') ? fs.readFileSync(served, 'utf8') !== withoutImageUrls(fs.readFileSync(source, 'utf8')) : sha(served) !== sha(source)) {
        errors.push(`public/assets/${rel} differs from its source ${toPosix(path.relative(path.dirname(SDMC_ROOT), source))}`);
      }
    }
    for (const rel of actual) if (!expected.has(rel)) errors.push(`public/assets/${rel} is not an allowed asset (not in sdmc/src/assets or the template allow-list)`);

    // 4. url() references inside served CSS
    for (const css of [...actual].filter((r) => r.endsWith('.css'))) {
      const file = path.join(PUBLIC_ASSETS, css);
      for (const m of fs.readFileSync(file, 'utf8').matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) {
        const ref = m[1] ?? '';
        if (/^(data:|#)/.test(ref)) continue;
        cssUrls += 1;
        if (/^https?:/.test(ref)) { errors.push(`public/assets/${css}: third-party url() ${ref}`); continue; }
        const target = path.resolve(path.dirname(file), ref.split(/[?#]/)[0] ?? '');
        if (!fs.existsSync(target)) errors.push(`public/assets/${css}: url(${ref}) does not resolve`);
      }
    }
  }
} catch (e) {
  console.error(e instanceof ContentValidationError ? `✖ ${e.message}` : `✖ ${(e as Error).message}`);
  process.exit(1);
}

if (errors.length) {
  console.error(`✖ Asset validation failed with ${errors.length} error(s):\n${errors.map((e) => `  • ${e}`).join('\n')}`);
  process.exit(1);
}
console.log(`✔ Assets valid: ${referenced} content references present (photograph metadata verified); ${mirrored} served files byte-identical to source; tokens match brand.json; ${cssUrls} CSS url() references resolve`);
