import { z } from 'zod';
import { assetPath, icon, iconItem, slug, text } from './primitives.ts';

export const serviceCategorySchema = z.strictObject({
  id: slug,
  title: text,
  short: text,
  summary: text,
  icon,
  order: z.number().int(),
  image: assetPath,
  imageIsPlaceholder: z.boolean(),
});

export const serviceSchema = z.strictObject({
  number: z.string().regex(/^\d{2}$/, 'must be a two-digit number'),
  // Slug format and uniqueness are reported by the cross-file rules with build.mjs's messages.
  slug: z.string(),
  categoryId: z.string(),
  title: text,
  summary: text,
  approval: text,
  approvalNote: text.optional(),
});

export const servicesSchema = z.strictObject({
  categories: z.array(serviceCategorySchema),
  services: z.array(serviceSchema),
  excluded: z.array(z.strictObject({ title: text, reason: text })).optional(),
});

// Required-key and length rules are cross-file (they need the service list); the shape here only
// fixes types so a wrong type is reported precisely.
export const serviceDetailSchema = z.strictObject({
  seoTitle: z.string(),
  seoDescription: z.string(),
  intro: z.array(text),
  audience: z.array(text),
  scope: z.array(iconItem),
  benefits: z.array(text),
  faqs: z.array(z.strictObject({ q: text, a: text })),
  /** Scope disclaimer shown under the scope grid (auditing, investment analysis). Must be preserved. */
  scopeNote: text.optional(),
});

export const serviceDetailsSchema = z.strictObject({
  _comment: z.string().optional(),
  approval: text,
  details: z.record(z.string(), serviceDetailSchema),
});
