// Loads the ORIGINAL static-site build engine (sdmc/build/build.mjs) as a test oracle, without
// modifying it: a temporary copy is written with (1) the template import pointed at the real
// sdmc/build/template.mjs, (2) ROOT pointed at sdmc/, and (3) the final `main();` call replaced
// by an export of its internal functions. If build.mjs changes shape, a replacement fails loudly.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { SDMC_ROOT } from '../../src/config/load.ts';

export interface Oracle {
  validateConfig(cfg: unknown): void;
  derive(cfg: unknown): any; // eslint-disable-line @typescript-eslint/no-explicit-any -- untyped legacy engine
  tokensCss(brand: unknown): string;
  engine: { render(tpl: string, data: unknown, name: string): string };
  pageContext(data: unknown, meta: unknown, outRel: string): any; // eslint-disable-line @typescript-eslint/no-explicit-any -- untyped legacy engine
  jsonLd(data: unknown, ctx: unknown, service?: unknown): string | null;
  errors: string[];
  warnings: string[];
}

function replaceOnce(src: string, find: string | RegExp, by: string, what: string): string {
  const out = src.replace(find, by);
  if (out === src) throw new Error(`oracle: could not patch ${what} in sdmc/build/build.mjs — the original build changed; update tests/integration/oracle.ts`);
  return out;
}

export async function loadOracle(variant: { env: 'staging' | 'production'; fixtures: boolean }): Promise<Oracle> {
  const buildDir = path.join(SDMC_ROOT, 'build');
  let src = fs.readFileSync(path.join(buildDir, 'build.mjs'), 'utf8');
  src = replaceOnce(src, "from './template.mjs'", `from '${pathToFileURL(path.join(buildDir, 'template.mjs')).href}'`, 'template import');
  src = replaceOnce(src, /const ROOT = path\.resolve\([^\n]*\);/, `const ROOT = ${JSON.stringify(SDMC_ROOT)};`, 'ROOT');
  src = replaceOnce(src, /\nmain\(\);\s*$/, '\nexport { validateConfig, derive, tokensCss, engine, errors, warnings, pageContext, jsonLd };\n', 'main() call');

  const file = path.join(os.tmpdir(), `sdmc-oracle-${process.pid}-${variant.env}-${variant.fixtures ? 'fx' : 'nofx'}.mjs`);
  fs.writeFileSync(file, src);
  const saved = { env: process.env.SDMC_ENV, fx: process.env.SDMC_FIXTURES };
  process.env.SDMC_ENV = variant.env;
  process.env.SDMC_FIXTURES = variant.fixtures ? '1' : '0';
  try {
    return (await import(/* @vite-ignore */ pathToFileURL(file).href)) as Oracle;
  } finally {
    restore('SDMC_ENV', saved.env);
    restore('SDMC_FIXTURES', saved.fx);
    fs.rmSync(file, { force: true });
  }
}

function restore(key: string, value: string | undefined): void {
  if (value === undefined) delete process.env[key];
  else process.env[key] = value;
}

/** Runs the original validator on a config object and returns its errors/warnings. */
export function oracleValidate(oracle: Oracle, cfg: unknown): { errors: string[]; warnings: string[] } {
  oracle.errors.length = 0;
  oracle.warnings.length = 0;
  oracle.validateConfig(cfg);
  const result = { errors: [...oracle.errors], warnings: [...oracle.warnings] };
  oracle.errors.length = 0;
  oracle.warnings.length = 0;
  return result;
}
