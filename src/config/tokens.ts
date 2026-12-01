import type { SdmcConfig } from './schemas/index.ts';

/**
 * CSS custom properties generated from brand.json. Output is byte-identical to
 * sdmc/build/build.mjs → tokensCss() (header comment included), so both sites share exactly the
 * same tokens. Verified by tests/integration/parity.test.ts.
 */
export function tokensCss(brand: SdmcConfig['brand']): string {
  const lines = ['/* GENERATED from src/config/brand.json by build/build.mjs — do not edit. */', ':root {'];
  for (const [k, v] of Object.entries(brand.colors)) lines.push(`  --sdmc-${k}: ${v};`);
  for (const [k, v] of Object.entries(brand.roles)) lines.push(`  --sdmc-${k}: ${v};`);
  lines.push(`  --sdmc-font-heading: ${brand.fonts.heading};`);
  lines.push(`  --sdmc-font-body: ${brand.fonts.body};`);
  lines.push('}', '');
  return lines.join('\n');
}
