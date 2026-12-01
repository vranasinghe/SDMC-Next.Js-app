// Content in sdmc/src/config uses the static site's relative `.html` links (for example
// "services.html#tax"). The Next.js app uses extensionless root-relative routes
// (docs/nextjs/ROUTE_MAPPING.md, decision D-5). This module is the single translation point.

const STATIC_PAGES = [
  'index.html',
  'about.html',
  'services.html',
  'industries.html',
  'knowledge-centre.html',
  'consultation.html',
  'contact.html',
  'privacy-policy.html',
  'terms.html',
  '404.html',
] as const;

export type StaticPage = (typeof STATIC_PAGES)[number];

const EXTERNAL = /^(https?:|mailto:|tel:)/;

/** True for links that leave the site (left untouched by the router). */
export function isExternalHref(href: string): boolean {
  return EXTERNAL.test(href);
}

/**
 * Converts a legacy relative `.html` href (optionally with `#fragment`) to the Next.js route.
 * `index.html` → `/`, `about.html` → `/about`, `services/tax-advisory.html#x` → `/services/tax-advisory#x`.
 * External and pure-fragment hrefs are returned unchanged.
 */
export function toRoute(href: string): string {
  if (isExternalHref(href) || href.startsWith('#')) return href;
  const [pathPart = '', fragment] = splitOnce(href, '#');
  const clean = pathPart.replace(/^(\.\.\/|\.\/)+/, '').replace(/^\//, '');
  if (!clean.endsWith('.html')) {
    throw new Error(`Not a legacy page href: "${href}"`);
  }
  const base = clean === 'index.html' ? '/' : `/${clean.slice(0, -'.html'.length)}`;
  return fragment === undefined ? base : `${base}#${fragment}`;
}

/** Legacy page path (no fragment) for an href, for validation against the known page set. */
export function legacyPagePath(href: string): string {
  return (splitOnce(href, '#')[0] ?? '').replace(/^(\.\.\/|\.\/)+/, '').replace(/^\//, '');
}

/** Every legacy page path the static site produces for the given service and article slugs. */
export function knownLegacyPages(serviceSlugs: readonly string[], articleSlugs: readonly string[] = []): Set<string> {
  return new Set<string>([
    ...STATIC_PAGES,
    ...serviceSlugs.map((s) => `services/${s}.html`),
    ...articleSlugs.map((s) => `articles/${s}.html`),
  ]);
}

function splitOnce(value: string, sep: string): [string, string | undefined] {
  const i = value.indexOf(sep);
  return i === -1 ? [value, undefined] : [value.slice(0, i), value.slice(i + 1)];
}
