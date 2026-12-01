import { z } from 'zod';
import { assetPath, cssVarRef, hexColor, href, link, slug, text } from './primitives.ts';

export const siteSchema = z.strictObject({
  name: text,
  shortName: text,
  tagline: text,
  taglineLines: z.array(text).min(1),
  domain: z.string().regex(/^https:\/\/[a-z0-9.-]+$/, 'must be an https origin without a trailing slash'),
  country: text,
  locale: text,
  language: text,
  industry: text,
  positioning: text,
  footerSummary: text,
  copyrightHolder: text,
  templateCredit: z.strictObject({ show: z.boolean(), text, note: text }),
  legalPagesApproved: z.boolean(),
});

export const seoSchema = z.strictObject({
  titleSuffix: z.string().min(1),
  homeTitle: text,
  defaultDescription: text,
  ogImage: assetPath,
  ogImageWidth: z.number().int().positive(),
  ogImageHeight: z.number().int().positive(),
  twitterCard: z.enum(['summary', 'summary_large_image']),
  themeColor: hexColor,
});

export const brandSchema = z.strictObject({
  colors: z.record(slug, hexColor),
  roles: z.record(slug, cssVarRef),
  fonts: z.strictObject({ heading: text, body: text, files: text }),
  logo: z.strictObject({
    src: assetPath,
    light: assetPath,
    icon: assetPath,
    favicon: assetPath,
    appleTouchIcon: assetPath,
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    alt: text,
    isPlaceholder: z.boolean(),
    note: text,
  }),
});

const phoneLink = z.strictObject({ label: text, display: text, href: z.string().regex(/^tel:\+[0-9]+$/, 'must be tel:+<digits>') });

export const contactSchema = z.strictObject({
  person: z.strictObject({ name: text, designation: text }),
  address: z.strictObject({
    lines: z.array(text).min(1),
    singleLine: text,
    short: text,
    streetAddress: text,
    locality: text,
    region: text,
    country: z.string().regex(/^[A-Z]{2}$/, 'must be an ISO 3166-1 alpha-2 code'),
  }),
  telephone: phoneLink,
  mobile: phoneLink,
  email: z.strictObject({ label: text, display: z.email(), href: z.string().regex(/^mailto:\S+@\S+$/, 'must be mailto:…') }),
  futureEmail: z.strictObject({ enabled: z.boolean(), display: z.email(), note: text }),
  mapLink: z.url({ protocol: /^https$/ }).nullable(),
  mapNote: text,
  openingHours: text.nullable(),
});

export const navigationSchema = z.strictObject({
  main: z.array(z.strictObject({ id: slug, label: text, href, dropdown: z.literal('serviceCategories').optional() })).min(1),
  cta: z.strictObject({ id: slug, label: text, href }),
  footerQuickLinks: z.array(link),
  legalLinks: z.array(link),
});

export const formsSchema = z.strictObject({
  consultation: z.strictObject({
    // Rule kept from build.mjs (cross-file validation reports the original message).
    endpoint: z.string().nullable(),
    previewNotice: text,
    privacyLabel: text,
    notAppointmentNote: text,
    modes: z.array(text).min(1),
    modesApproval: text,
    deniedFieldNames: z.array(text),
  }),
});
