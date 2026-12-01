import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import type { ReactNode } from 'react';
import { getStaticConfig } from '@/config';
import { getEnv } from '@/lib/env';
import { FONT_PRELOADS, FONT_STYLESHEET, ICON_STYLESHEET, STYLESHEETS } from '@/config/assets';
import { robotsFor } from '@/lib/seo/pageMetadata';

// Root layout. M2 adds the static site's <head> asset loading, unchanged:
//   icons → font preloads → fonts.css → the 10 stylesheets in the original cascade order.
// Assets are served from /assets/… (public/assets, synced from sdmc/src/assets), so every
// stylesheet keeps its relative url()s. Page-level metadata (canonical, Open Graph, Twitter) comes
// from each route (src/lib/seo/pageMetadata.ts); these are the defaults. Staging stays
// noindex,nofollow.
// Every route renders per request: content comes from the database and each response carries its
// own CSP nonce (src/proxy.ts). Nothing is prerendered at build time.
export const dynamic = 'force-dynamic';

// The layout uses only developer-controlled configuration (no database read).
export function generateMetadata(): Metadata {
  const { seo } = getStaticConfig();
  // No metadataBase: every metadata URL is already absolute (pageMetadata.ts), and with a
  // metadataBase Next.js rewrites the home canonical https://sdmc.lk/ to https://sdmc.lk.
  return {
    title: seo.homeTitle,
    description: seo.defaultDescription,
    robots: robotsFor({ robots: null, draftOnly: false }, getEnv().isProduction),
    icons: { icon: [{ url: '/brand/sdmc-logo.png', type: 'image/png' }] },
  };
}

export function generateViewport(): Viewport {
  return { width: 'device-width', initialScale: 1, themeColor: getStaticConfig().seo.themeColor };
}

// The admin panel (/admin) has its own stylesheet (src/app/admin/admin.css): the website's
// Bootstrap cascade is not loaded there, and admin CSS never reaches public pages. The proxy marks
// each request's area; links between the two areas are plain <a> elements (full page loads).
export default async function RootLayout({ children }: { children: ReactNode }) {
  const { site } = getStaticConfig();
  const isAdmin = (await headers()).get('x-sdmc-area') === 'admin';
  if (isAdmin) {
    return (
      <html lang={site.language}>
        <head>
          <link rel="stylesheet" href={FONT_STYLESHEET} />
          {/* The website's icon subset (scoped to .bi classes), so icon pickers show the real glyphs. */}
          <link rel="stylesheet" href={ICON_STYLESHEET} />
        </head>
        <body>{children}</body>
      </html>
    );
  }
  return (
    <html lang={site.language}>
      <head>
        {FONT_PRELOADS.map((href) => (
          <link key={href} rel="preload" href={href} as="font" type="font/woff2" crossOrigin="" />
        ))}
        {/* Deliberately plain <link> tags (not CSS imports): the original stylesheets are served
            unchanged, at their original URLs, in their original order (docs/nextjs/M2_REPORT.md §3).
            With server hosting, production links them separately as well: the static build's
            purged bundle was computed from build-time pages, and content published later from the
            admin (icons, lists) could need selectors it had removed (docs/admin/01_ARCHITECTURE.md). */}
        <link rel="stylesheet" href={FONT_STYLESHEET} />
        {STYLESHEETS.map((href) => (
          <link key={href} rel="stylesheet" href={href} />
        ))}
      </head>
      <body>{children}</body>
    </html>
  );
}
