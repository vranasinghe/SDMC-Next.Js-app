import { z } from 'zod';

// Shared building blocks. Objects are strict everywhere: an unknown or misspelt key in
// sdmc/src/config fails validation instead of being silently dropped.

export const text = z.string().trim().min(1, 'must be a non-empty string');
export const hexColor = z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'must be a #RRGGBB colour');
export const cssVarRef = z.string().regex(/^var\(--sdmc-[a-z0-9-]+\)$/, 'must be var(--sdmc-…)');
export const slug = z.string().regex(/^[a-z0-9-]+$/, 'must match ^[a-z0-9-]+$');
export const icon = z.string().regex(/^bi-[a-z0-9-]+$/, 'must be a Bootstrap Icons class (bi-…)');
export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'must be an ISO date (YYYY-MM-DD)');
/** Repository-relative asset path as used by the static site, e.g. assets/images/brand/x.svg */
export const assetPath = z.string().regex(/^assets\/[A-Za-z0-9/_.-]+\.[a-z0-9]+$/, 'must be an assets/… path');
/** Link as written in the static site's content: relative .html page (+ optional #fragment), or tel:/mailto:/https: */
export const href = z.string().regex(/^(?:[a-z0-9/-]+\.html(?:#[A-Za-z0-9_-]+)?|#[A-Za-z0-9_-]+|tel:\+?[0-9]+|mailto:[^\s]+|https:\/\/\S+)$/, 'must be a relative .html link, #fragment, tel:, mailto: or https: URL');

export const link = z.strictObject({ label: text, href });
export const iconItem = z.strictObject({ icon, title: text, text });
export const titleText = z.strictObject({ title: text, text });

/** Heading pattern used by most sections: eyebrow + lead + highlighted words. */
export const headingFields = { eyebrow: text, headingLead: text, headingHighlight: text } as const;
