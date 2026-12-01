// Legacy URL table (docs/nextjs/ROUTE_MAPPING.md, TEST_MATRIX N10): every `.html` URL the static
// site publishes for this environment gets ONE permanent redirect to its route. Explicit entries,
// no wildcard: an unknown `.html` URL stays a direct 404 (no hop), and a page that is not
// published in this environment (legal drafts in production) gets no redirect.
// Applied by next.config.ts redirects() (permanent: 308). Articles created in the admin never had a
// .html address, so the table stays the static configuration's.

export interface LegacyRedirect {
  readonly source: string;
  readonly destination: string;
}

export function legacyRedirects(pages: ReadonlyArray<{ key: string; route: string }>): LegacyRedirect[] {
  return pages
    .filter((p) => p.key !== '404.html') // the 404 page is served for unknown URLs, never redirected to
    .map((p) => ({ source: `/${p.key}`, destination: p.route }));
}

/** build.mjs sitemap order: the homepage, then top-level pages, then nested pages, each alphabetical. */
export function sitemapOrder(key: string): string {
  return key === 'index.html' ? '0' : key.includes('/') ? `2${key}` : `1${key}`;
}
