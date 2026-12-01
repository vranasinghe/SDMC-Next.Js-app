// npm run sync:assets (also runs automatically before `dev` and `build`).
// Regenerates public/assets from the single source: sdmc/src/assets (css, fonts, images), the
// allow-listed template file(s) in sdmc/build/asset-manifest.json, and the design tokens
// generated from brand.json. Fonts are copied byte for byte; stylesheets are copied with their
// image url()s replaced by `none` (photographs are not shipped). Nothing is optimised again.
import fs from 'node:fs';
import path from 'node:path';
import { expectedPublicAssets, GENERATED_TOKENS, PUBLIC_ASSETS, withoutImageUrls } from '../src/config/assets.ts';
import { ContentValidationError, loadConfig } from '../src/config/load.ts';
import { tokensCss } from '../src/config/tokens.ts';

try {
  const { config } = loadConfig();
  const expected = expectedPublicAssets();
  fs.rmSync(PUBLIC_ASSETS, { recursive: true, force: true });
  let bytes = 0;
  for (const [rel, source] of expected) {
    const target = path.join(PUBLIC_ASSETS, rel);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    if (source === null) {
      if (rel !== GENERATED_TOKENS) throw new Error(`no generator for ${rel}`);
      fs.writeFileSync(target, tokensCss(config.brand));
    } else {
      if (!fs.existsSync(source)) throw new Error(`missing source file ${source}`);
      if (source.endsWith('.css')) fs.writeFileSync(target, withoutImageUrls(fs.readFileSync(source, 'utf8')));
      else fs.copyFileSync(source, target);
    }
    bytes += fs.statSync(target).size;
  }
  console.log(`✔ Synced ${expected.size} files (${(bytes / 1024 / 1024).toFixed(1)} MB) into public/assets`);
} catch (e) {
  console.error(e instanceof ContentValidationError ? `✖ ${e.message}` : `✖ ${(e as Error).message}`);
  process.exit(1);
}
