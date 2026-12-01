// FAQ answers may contain `{{ contact.telephone.display }}` placeholders (as faqs.json does), so a
// changed phone number or address keeps one source. Only these paths are allowed; they resolve
// against the developer-controlled contact configuration when the page renders.

export const ALLOWED_PLACEHOLDERS = [
  'contact.telephone.display',
  'contact.mobile.display',
  'contact.email.display',
  'contact.address.singleLine',
  'site.name',
] as const;

const PLACEHOLDER = /\{\{\s*([\w.-]+)\s*\}\}/g;

export function unknownPlaceholders(text: string): string[] {
  const allowed: ReadonlySet<string> = new Set(ALLOWED_PLACEHOLDERS);
  return [...text.matchAll(PLACEHOLDER)].map((m) => m[1] ?? '').filter((p) => !allowed.has(p));
}
