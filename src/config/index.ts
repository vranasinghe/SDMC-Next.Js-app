import { getEnv } from '../lib/env.ts';
import { loadConfig, readFixtureArticles } from './load.ts';
import { buildContent } from './repositories.ts';
import type { Content } from './repositories.ts';
import type { SdmcConfig } from './schemas/index.ts';

// Content layer: schemas, the validated static configuration, the typed `Content` model and its
// query helpers. Pure and database-free.
//
// The PUBLIC WEBSITE reads its content per request from the published database revisions:
//   import { getContent } from '@/server/publishing/content';   // async, per request
// The functions below read only the developer-controlled configuration in sdmc/src/config.

/** Validated developer-controlled configuration (site, brand, contact, navigation, SEO, copy …). */
export function getStaticConfig(): SdmcConfig {
  return loadConfig().config;
}

let staticContent: Content | undefined;

/**
 * `Content` derived from the configuration files alone, as the static site built it. Used by the
 * configuration import (as the baseline), by tests and by tooling, never by the public routes.
 */
export function getStaticContent(): Content {
  if (!staticContent) {
    const env = getEnv();
    const { config } = loadConfig();
    const fixtures = env.fixtures ? readFixtureArticles(undefined, config.articles.categories) : [];
    staticContent = buildContent(config, env, fixtures);
  }
  return staticContent;
}

export * from './repositories.ts';
export { allPages, getPage, resolveArticlePage, resolvePage, resolveServicePage } from './pages.ts';
export type { Crumb, PageKey, PageMeta } from './pages.ts';
export { ContentValidationError } from './load.ts';
export type { SdmcConfig, Article, Photo } from './schemas/index.ts';
