import { z } from 'zod';
import { articleBodySchema } from '../../lib/content/article-body.ts';
import { isApprovedIcon } from '../../lib/content/icons.ts';
import { unknownPlaceholders } from '../../lib/content/placeholders.ts';
import { isHttpsUrl } from '../../lib/content/safe-url.ts';
import { slugSchema } from '../../lib/content/slug.ts';

// Two schemas per content type:
//   *DraftSchema     what "Save draft" accepts (server-side validation of the editor payload).
//                    Drafts may be incomplete, but every value present must be well-formed.
//   *SnapshotSchema  what "Publish" requires. The validated snapshot is stored as an immutable
//                    revision and is the ONLY thing the public website reads.

const id = z.string().trim().min(1).max(40);
const trimmed = (max: number) => z.string().trim().max(max, `must be at most ${max} characters`);
const required = (max: number, what = 'This field') => z.string().trim().min(1, `${what} is required`).max(max, `must be at most ${max} characters`);
const optionalText = (max: number) => trimmed(max).nullable().transform((v) => (v ? v : null));
const textList = (maxItems: number, maxLen: number) => z.array(z.string().trim().max(maxLen, `items must be at most ${maxLen} characters`)).max(maxItems, `at most ${maxItems} items`).transform((a) => a.filter(Boolean));
const icon = z.string().refine(isApprovedIcon, 'choose an icon from the approved set');
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'use the date picker (YYYY-MM-DD)').refine((d) => { const t = new Date(`${d}T00:00:00Z`); return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === d; }, 'is not a valid date'); // rejects 2026-02-30 (Date.parse rolls it over)
export const version = z.number().int().min(1);
export const approvalStatus = z.enum(['draft', 'approved']);

export const imageRef = z.strictObject({ mediaId: id, alt: required(200, 'Alternative text') });
export type ImageRef = z.infer<typeof imageRef>;

// ------------------------------------------------------------------ services

export const scopeItem = z.strictObject({ icon, title: trimmed(80), text: trimmed(300) });

export const serviceDraftSchema = z.strictObject({
  title: required(120, 'Service title'),
  slug: slugSchema,
  categoryId: id,
  number: z.string().trim().regex(/^\d{2}$/, 'must be two digits, e.g. 07'),
  summary: trimmed(300),
  introduction: textList(10, 2000),
  scope: z.array(scopeItem).max(8, 'at most 8 scope items'),
  scopeNote: optionalText(500),
  audience: textList(12, 200),
  benefits: textList(12, 200),
  relatedServiceIds: z.array(id).max(3, 'choose at most 3 related services'),
  icon: icon.nullable(),
  imageMediaId: id.nullable(),
  imageAlt: trimmed(200),
  seoTitle: trimmed(70),
  seoDescription: trimmed(200),
  approvalStatus,
  approvalNote: optionalText(500),
});
export type ServiceDraft = z.infer<typeof serviceDraftSchema>;

export const serviceSnapshotSchema = z.strictObject({
  slug: slugSchema,
  categoryId: id,
  number: z.string().regex(/^\d{2}$/),
  title: required(120, 'Service title'),
  summary: required(300, 'Short description'),
  introduction: z.array(required(2000)).min(1, 'Add at least one introduction paragraph'),
  scope: z.array(z.strictObject({ icon, title: required(80, 'Scope title'), text: required(300, 'Scope text') })).length(4, 'The public page shows exactly 4 scope items (2 × 2 grid)'),
  scopeNote: z.string().nullable(),
  audience: z.array(required(200)).min(1, 'Add at least one target audience'),
  benefits: z.array(required(200)).min(1, 'Add at least one benefit'),
  relatedServiceIds: z.array(id).max(3),
  icon: icon.nullable(),
  image: imageRef.nullable(),
  seoTitle: required(70, 'SEO page title'),
  seoDescription: z.string().trim().min(50, 'Meta description should be at least 50 characters (aim for 70–160)').max(200, 'Meta description must be at most 200 characters'),
  approvalStatus,
  approvalNote: z.string().nullable(),
});
export type ServiceSnapshot = z.infer<typeof serviceSnapshotSchema>;

export const categoryInputSchema = z.strictObject({
  title: required(120, 'Category title'),
  slug: slugSchema,
  shortTitle: required(60, 'Short title'),
  description: required(400, 'Summary'),
  icon,
  imageMediaId: id.nullable(),
  imageAlt: trimmed(200),
});
export type CategoryInput = z.infer<typeof categoryInputSchema>;

// ------------------------------------------------------------------ industries

export const industryDraftSchema = z.strictObject({
  title: required(120, 'Industry name'),
  slug: slugSchema,
  summary: trimmed(300),
  description: trimmed(2000),
  icon,
  imageMediaId: id.nullable(),
  imageAlt: trimmed(200),
  serviceIds: z.array(id).max(8, 'choose at most 8 related services'),
  approvalStatus,
});
export type IndustryDraft = z.infer<typeof industryDraftSchema>;

export const industrySnapshotSchema = z.strictObject({
  slug: slugSchema,
  title: required(120, 'Industry name'),
  summary: required(300, 'Short description'),
  description: required(2000, 'Detailed description'),
  icon,
  imagePath: z.string().nullable(),
  imageIsPlaceholder: z.boolean(),
  image: imageRef.nullable(),
  serviceIds: z.array(id).min(1, 'Choose at least one related service').max(8),
  approvalStatus,
});
export type IndustrySnapshot = z.infer<typeof industrySnapshotSchema>;

// ------------------------------------------------------------------ consultants

export const consultantDraftSchema = z.strictObject({
  name: required(120, 'Name'),
  slug: slugSchema,
  designation: trimmed(160),
  biography: optionalText(3000),
  qualifications: textList(15, 200),
  memberships: textList(15, 200),
  initials: z.string().trim().max(4, 'at most 4 characters').regex(/^[A-Za-z]*$/, 'letters only'),
  portraitMediaId: id.nullable(),
  portraitAlt: trimmed(200),
  internalNote: trimmed(1000),
});
export type ConsultantDraft = z.infer<typeof consultantDraftSchema>;

export const consultantSnapshotSchema = z.strictObject({
  slug: slugSchema,
  name: required(120, 'Name'),
  designation: required(160, 'Designation'),
  biography: z.string().nullable(),
  qualifications: z.array(required(200)),
  memberships: z.array(required(200)),
  initials: z.string().regex(/^[A-Z]{1,4}$/, 'Initials (1–4 capital letters) are required for the fallback'),
  portrait: imageRef.nullable(),
  placeholderPath: z.string().nullable(),
});
export type ConsultantSnapshot = z.infer<typeof consultantSnapshotSchema>;

// ------------------------------------------------------------------ knowledge centre

export const reference = z.strictObject({ label: required(200, 'Reference label'), url: z.string().trim().refine(isHttpsUrl, 'must be a full https:// address') });

export const articleDraftSchema = z.strictObject({
  title: required(200, 'Title'),
  slug: slugSchema,
  excerpt: trimmed(400),
  body: articleBodySchema,
  categoryId: id,
  featuredImageMediaId: id.nullable(),
  featuredImageAlt: trimmed(200),
  author: optionalText(120),
  reviewer: optionalText(160),
  references: z.array(reference).max(20, 'at most 20 references'),
  publishedDate: isoDate.nullable(),
  reviewedDate: isoDate.nullable(),
  taxYear: optionalText(40),
  seoTitle: optionalText(70),
  seoDescription: optionalText(200),
  approved: z.boolean(),
});
export type ArticleDraft = z.infer<typeof articleDraftSchema>;

export const articleSnapshotSchema = z.strictObject({
  slug: slugSchema,
  title: required(200, 'Title'),
  excerpt: required(400, 'Excerpt'),
  body: articleBodySchema.refine((b) => b.length > 0, 'The article body is empty'),
  categoryId: id,
  featuredImage: imageRef.nullable(),
  author: z.string().nullable(),
  reviewer: required(160, 'Professional reviewer'),
  references: z.array(reference),
  publishedDate: required(10, 'Published date').pipe(isoDate),
  reviewedDate: required(10, 'Reviewed date').pipe(isoDate),
  taxYear: z.string().nullable(),
  seoTitle: z.string().nullable(),
  seoDescription: z.string().nullable(),
  approved: z.literal(true, { error: 'Confirm professional approval before publishing' }),
});
export type ArticleSnapshot = z.infer<typeof articleSnapshotSchema>;

export const articleCategoryInputSchema = z.strictObject({ title: required(80, 'Category title'), slug: slugSchema });

// ------------------------------------------------------------------ FAQs

const placeholdersOk = (s: string) => unknownPlaceholders(s).length === 0;
const answer = (min: number) =>
  z.string().trim().min(min, 'Answer is required').max(2000, 'must be at most 2000 characters').refine(placeholdersOk, {
    message: 'contains an unknown {{ placeholder }} (allowed: contact.telephone.display, contact.mobile.display, contact.email.display, contact.address.singleLine, site.name)',
  });

export const faqDraftSchema = z.strictObject({
  question: required(300, 'Question'),
  answer: answer(0),
  serviceId: id.nullable(),
});
export type FaqDraft = z.infer<typeof faqDraftSchema>;

export const faqSnapshotSchema = z.strictObject({
  key: z.string().regex(/^[a-z0-9-]+$/),
  question: required(300, 'Question'),
  answer: answer(1),
  serviceId: id.nullable(),
});
export type FaqSnapshot = z.infer<typeof faqSnapshotSchema>;

// ------------------------------------------------------------------ helpers

/** Zod issues → { "scope.2.title": "message" } for the editors. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.map(String).join('.') || '_form';
    out[key] ??= issue.message;
  }
  return out;
}
