import { sitemapOrder } from '../routing/redirects.ts';

// robots.txt and sitemap.xml, byte for byte as build.mjs writes them (only the sitemap URLs are
// adapted to the extensionless routes, decision D-5). Staging: crawling disallowed, no sitemap.

export function robotsTxt(domain: string, isProduction: boolean): string {
  return isProduction ? `User-agent: *\nAllow: /\n\nSitemap: ${domain}/sitemap.xml\n` : 'User-agent: *\nDisallow: /\n';
}

/** Production only (staging publishes no sitemap). `pages`: every page with `sitemap: true`. */
export function sitemapXml(domain: string, pages: ReadonlyArray<{ key: string; route: string; sitemap: boolean }>): string {
  const urls = pages
    .filter((p) => p.sitemap)
    .sort((a, b) => (sitemapOrder(a.key) < sitemapOrder(b.key) ? -1 : 1))
    .map((p) => `  <url><loc>${p.route === '/' ? `${domain}/` : domain + p.route}</loc></url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}
