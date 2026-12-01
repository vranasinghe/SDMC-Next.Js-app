import { z } from 'zod';
import { assetPath, headingFields, href, icon, iconItem, isoDate, link, slug, text, titleText } from './primitives.ts';

export const homeSchema = z.strictObject({
  approval: text,
  hero: z.strictObject({
    eyebrow: text,
    headingLine1: text,
    headingLine2Lead: text,
    headingLine2Highlight: text,
    text,
    primaryCta: link,
    secondaryCta: link,
  }),
  expertise: z.array(z.strictObject({ title: text, photoId: slug, icon, text, href, backLabel: text })),
  about: z.strictObject({ ...headingFields, paragraphs: z.array(text), points: z.array(text), cta: link }),
  services: z.strictObject({ ...headingFields, text, bottomText: text, bottomLink: link }),
  whyChoose: z.strictObject({ ...headingFields, text, items: z.array(titleText), itemsApproval: text, cta: link }),
  principles: z.strictObject({ ...headingFields, text, approval: text, items: z.array(iconItem) }),
  industries: z.strictObject({ ...headingFields, text }),
  process: z.strictObject({ ...headingFields, text, steps: z.array(iconItem) }),
  team: z.strictObject({ ...headingFields }),
  faq: z.strictObject({ ...headingFields }),
  form: z.strictObject({ title: text, text }),
  knowledge: z.strictObject({ ...headingFields, cta: link }),
});

export const aboutSchema = z.strictObject({
  approval: text,
  intro: z.strictObject({ ...headingFields, paragraphs: z.array(text) }),
  approach: z.strictObject({ ...headingFields, steps: z.array(iconItem) }),
  mission: z.strictObject({ label: text, text }),
  vision: z.strictObject({ label: text, text }),
  expertise: z.strictObject({ ...headingFields }),
  team: z.strictObject({ ...headingFields, text }),
});

export const industriesSchema = z.strictObject({
  approval: text,
  note: text,
  industries: z.array(
    z.strictObject({
      id: slug,
      title: text,
      icon,
      summary: text,
      image: assetPath,
      imageIsPlaceholder: z.boolean(),
      text,
      serviceSlugs: z.array(z.string()),
    }),
  ),
});

export const consultantsSchema = z.strictObject({
  consultants: z.array(
    z.strictObject({
      id: slug,
      name: text,
      designation: text,
      initials: text,
      photo: assetPath.nullable(),
      placeholder: assetPath,
      photoAlt: text,
      bio: text.nullable(),
      qualifications: z.array(text),
      memberships: z.array(text),
      note: text,
    }),
  ),
});

export const faqsSchema = z.strictObject({
  approval: text,
  faqs: z.array(z.strictObject({ id: slug, question: text, answer: text })),
});

// Article fields stay loosely typed here: build.mjs reports missing fields, unknown categories,
// approval and reference rules with its own messages (cross-file rules), and those are kept.
export const articleSchema = z.strictObject({
  slug: z.string().optional(),
  title: z.string().optional(),
  category: z.string().optional(),
  excerpt: z.string().optional(),
  date: z.union([isoDate, z.literal('')]).optional(),
  reviewedDate: z.union([isoDate, z.literal('')]).optional(),
  taxYear: text.optional(),
  reviewer: text.optional(),
  approved: z.boolean().optional(),
  body: z.array(z.strictObject({ heading: text.optional(), text })).optional(),
  references: z.array(z.strictObject({ label: text, url: z.string() })).optional(),
});

export const articlesSchema = z.strictObject({
  categories: z.array(text).min(1),
  articles: z.array(articleSchema),
  emptyState: z.strictObject({ title: text, text }),
});

export const fixtureArticlesSchema = z.strictObject({
  _comment: z.string().optional(),
  articles: z.array(articleSchema),
});

const legalSection = z.strictObject({ heading: text, guide: text });
export const legalSchema = z.strictObject({
  _comment: z.string().optional(),
  notice: text,
  privacy: z.strictObject({ sections: z.array(legalSection).min(1) }),
  terms: z.strictObject({ sections: z.array(legalSection).min(1) }),
});

const imageVariant = z.strictObject({ path: assetPath, width: z.number().int().positive(), height: z.number().int().positive(), bytes: z.number().int().positive() });

export const photoSchema = z.strictObject({
  id: slug,
  src: assetPath,
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  alt: z.string(),
  focal: z.string().regex(/^\d{1,3}% \d{1,3}%$/, 'must be "<x>% <y>%"'),
  sources: z.array(imageVariant).min(1),
  sizes: text,
  /** Separate mobile crop; only the hero has one today, every other photograph uses null. */
  mobile: imageVariant.nullable(),
  decorative: z.boolean(),
});

export const photographySchema = z.strictObject({
  assets: z.record(slug, photoSchema),
});
