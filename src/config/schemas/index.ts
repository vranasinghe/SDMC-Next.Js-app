import type { z } from 'zod';
import { aboutSchema, articlesSchema, consultantsSchema, faqsSchema, homeSchema, industriesSchema, legalSchema, photographySchema } from './content.ts';
import { serviceDetailsSchema, servicesSchema } from './services.ts';
import { brandSchema, contactSchema, formsSchema, navigationSchema, seoSchema, siteSchema } from './site.ts';

/** One schema per file in sdmc/src/config. Keys are the file names without `.json`. */
export const configSchemas = {
  site: siteSchema,
  contact: contactSchema,
  brand: brandSchema,
  navigation: navigationSchema,
  services: servicesSchema,
  'service-details': serviceDetailsSchema,
  consultants: consultantsSchema,
  faqs: faqsSchema,
  industries: industriesSchema,
  articles: articlesSchema,
  seo: seoSchema,
  forms: formsSchema,
  home: homeSchema,
  about: aboutSchema,
  legal: legalSchema,
  photography: photographySchema,
} as const;

export type ConfigName = keyof typeof configSchemas;

/** The 15 files build.mjs requires (`validateConfig` → `need`). photography.json is optional there too. */
export const REQUIRED_CONFIG: readonly ConfigName[] = [
  'site', 'contact', 'brand', 'navigation', 'services', 'service-details', 'consultants', 'faqs',
  'industries', 'articles', 'seo', 'forms', 'home', 'about', 'legal',
];

export type SdmcConfig = { [K in Exclude<ConfigName, 'photography'>]: z.infer<(typeof configSchemas)[K]> } & {
  photography?: z.infer<typeof photographySchema>;
};

export type Article = z.infer<typeof articlesSchema>['articles'][number];
export type Photo = z.infer<typeof photographySchema>['assets'][string];

export { fixtureArticlesSchema } from './content.ts';
