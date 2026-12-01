import fs from 'node:fs';
import path from 'node:path';
import type { z } from 'zod';
import { articleRules, checkRules } from './rules.ts';
import { configSchemas, fixtureArticlesSchema, REQUIRED_CONFIG } from './schemas/index.ts';
import type { Article, ConfigName, SdmcConfig } from './schemas/index.ts';

// Developer-controlled configuration lives in site/src/config inside this Next.js project.
// Server/build-time only (node:fs). Never import this module from a Client Component.

/**
 * site/ relative to the Next.js project root (npm scripts, `next build` and Vitest run there).
 * Read on each server process. `turbopackIgnore` keeps output tracing from bundling the whole repository.
 */
export const SDMC_ROOT = path.resolve(/* turbopackIgnore: true */ process.cwd(), 'site');
export const CONFIG_DIR = path.join(SDMC_ROOT, 'src', 'config');
export const FIXTURE_FILE = path.join(SDMC_ROOT, 'tests', 'fixtures', 'articles.json');

export class ContentValidationError extends Error {
  readonly errors: readonly string[];
  constructor(errors: readonly string[]) {
    super(`Content validation failed with ${errors.length} error(s):\n${errors.map((e) => `  • ${e}`).join('\n')}`);
    this.name = 'ContentValidationError';
    this.errors = errors;
  }
}

export interface LoadedConfig {
  config: SdmcConfig;
  warnings: string[];
}

/** Validates already-parsed config objects (used by the loader and by tests with mutated copies). */
export function validateConfigObjects(raw: Record<string, unknown>): LoadedConfig {
  const errors: string[] = [];
  for (const name of Object.keys(raw)) {
    if (!(name in configSchemas)) errors.push(`config/${name}.json is not a known configuration file (add a schema in src/config/schemas)`);
  }
  for (const name of REQUIRED_CONFIG) if (!(name in raw)) errors.push(`config/${name}.json is missing`);
  if (errors.length) throw new ContentValidationError(errors);

  const parsed: Partial<Record<ConfigName, unknown>> = {};
  for (const [name, schema] of Object.entries(configSchemas) as Array<[ConfigName, z.ZodType]>) {
    if (!(name in raw)) continue;
    const result = schema.safeParse(raw[name]);
    if (result.success) parsed[name] = result.data;
    else for (const issue of result.error.issues) errors.push(`config/${name}.json: ${formatPath(issue.path)}${issue.message}`);
  }
  if (errors.length) throw new ContentValidationError(errors);

  const config = parsed as SdmcConfig;
  const rules = checkRules(config, JSON.stringify(raw));
  if (rules.errors.length) throw new ContentValidationError(rules.errors);
  return { config, warnings: rules.warnings };
}

/** Reads every *.json in the config directory. Invalid JSON is an error, never skipped. */
export function readConfigDir(dir: string = CONFIG_DIR): Record<string, unknown> {
  // turbopackIgnore: build-time reads (see SDMC_ROOT); never traced into the server output.
  if (!fs.existsSync(/* turbopackIgnore: true */ dir)) throw new ContentValidationError([`configuration directory not found: ${dir}`]);
  const raw: Record<string, unknown> = {};
  const errors: string[] = [];
  for (const file of fs.readdirSync(/* turbopackIgnore: true */ dir).filter((f) => f.endsWith('.json')).sort()) {
    try {
      raw[file.replace(/\.json$/, '')] = JSON.parse(fs.readFileSync(/* turbopackIgnore: true */ path.join(dir, file), 'utf8'));
    } catch (e) {
      errors.push(`config/${file}: invalid JSON — ${(e as Error).message}`);
    }
  }
  if (errors.length) throw new ContentValidationError(errors);
  return raw;
}

/** Test fixture articles (staging only; the caller enforces the environment rule). */
export function readFixtureArticles(file: string = FIXTURE_FILE, categories: readonly string[] = []): Article[] {
  const result = fixtureArticlesSchema.safeParse(JSON.parse(fs.readFileSync(/* turbopackIgnore: true */ file, 'utf8')));
  if (!result.success) throw new ContentValidationError(result.error.issues.map((i) => `fixtures/articles.json: ${formatPath(i.path)}${i.message}`));
  const errors = articleRules(result.data.articles, categories).map((e) => e.replace(/^articles\.json/, 'fixtures/articles.json'));
  if (errors.length) throw new ContentValidationError(errors);
  return result.data.articles;
}

let cache: LoadedConfig | undefined;

/** Validated configuration, loaded once per process. Throws ContentValidationError with every problem found. */
export function loadConfig(): LoadedConfig {
  cache ??= validateConfigObjects(readConfigDir());
  return cache;
}

function formatPath(p: ReadonlyArray<PropertyKey>): string {
  return p.length ? `${p.map(String).join('.')}: ` : '';
}
