import type { Metadata } from 'next';
import type { Content, PageMeta } from '@/config';

/** Absolute URL of a route on the production domain (home: `https://sdmc.lk/`). */
export function absoluteUrl(domain: string, route: string): string {
  return route === '/' ? `${domain}/` : `${domain}${route}`;
}

/** build.mjs pageContext(): staging is always noindex,nofollow; production uses the page's own value. */
export function robotsFor(page: Pick<PageMeta, 'robots' | 'draftOnly'>, isProduction: boolean): string {
  return isProduction && !page.draftOnly ? (page.robots ?? 'index,follow') : 'noindex,nofollow';
}

/**
 * Page metadata, ported from partials/head.html + build.mjs pageContext():
 *   title, description, robots (the original strings, e.g. "index,follow"), canonical,
 *   Open Graph (type, site_name, locale, title, description, url, image) and Twitter
 *   (card, title, description, image).
 *
 * Adapted (docs/nextjs/M8_REPORT.md §3): the canonical and og:url are the extensionless routes
 * (`https://sdmc.lk/about` instead of `…/about.html`, decision D-5). The 404 page has no canonical
 * and no og:url (M0 finding F-04: the static 404 pointed its canonical at /404.html).
 */
export function pageMetadata(page: PageMeta, c: Content): Metadata {
  const { site, seo } = c.config;
  const url = page.key === '404.html' ? undefined : absoluteUrl(site.domain, page.route);
  return {
    title: page.title,
    description: page.description,
    robots: robotsFor(page, c.env.isProduction),
    ...(url ? { alternates: { canonical: url } } : {}),
    openGraph: {
      type: 'website',
      siteName: site.name,
      locale: site.locale,
      title: page.title,
      description: page.description,
      ...(url ? { url } : {}),
    },
    twitter: { card: seo.twitterCard, title: page.title, description: page.description },
  };
}
