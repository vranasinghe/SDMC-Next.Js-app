import { z } from 'zod';

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Slugs that would collide with fixed routes or look like system paths. */
export const RESERVED_SLUGS = new Set(['admin', 'api', 'new', 'edit', 'preview', 'categories', 'media', 'assets', '_next']);

export const slugSchema = z
  .string()
  .trim()
  .min(2, 'must be at least 2 characters')
  .max(80, 'must be at most 80 characters')
  .regex(SLUG_PATTERN, 'use lowercase letters, numbers and single hyphens (e.g. tax-advisory)')
  .refine((s) => !RESERVED_SLUGS.has(s), 'is reserved by the website');

/** "Tax Advisory & Compliance" → "tax-advisory-and-compliance". Never returns an empty string for real input. */
export function slugify(input: string): string {
  return input
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-')
    .slice(0, 80)
    .replace(/-+$/g, '');
}
