import { Fragment } from 'react';
import type { ReactNode } from 'react';
import { BackToTop } from '@/components/layout/BackToTop';
import { Footer } from '@/components/layout/Footer';
import { Header } from '@/components/layout/Header';
import { NavigationLoader } from '@/components/layout/NavigationLoader';
import { PageBanner } from '@/components/layout/PageBanner';
import { RevealController } from '@/components/layout/RevealController';
import { SkipToContent } from '@/components/layout/SkipToContent';
import { TopBar } from '@/components/layout/TopBar';
import { JsonLd } from '@/components/seo/JsonLd';
import { getBrandConfig, getContact, getLegalPublication, getNavigation, getServiceCategories, getSiteConfig } from '@/config';
import type { Content, PageMeta } from '@/config';
import { structuredData } from '@/lib/seo/structuredData';

/**
 * layouts/base.html: skip link → top bar → header → <main id="main" tabindex="-1"> (banner when
 * the page has a breadcrumb, then the page content) → footer → back-to-top.
 *
 * Deviation (docs/nextjs/M3_REPORT.md §3, C2): the page's front-matter `bodyClass` is placed on
 * <main> instead of <body>, because one root layout renders <body> for every route. The CSS only
 * uses these classes as ancestor selectors (`.sdmc-home .feature-area`, `.sdmc-about-page
 * .about-area`), which <main> satisfies.
 *
 * JSON-LD (M8): the static site wrote it in <head>; here it is the last element of the shell in
 * <body>, the placement Next.js documents for the App Router (search engines read both). The
 * page-parity comparison skips it on both sides, because it is data, not rendered content.
 *
 * `content` is the request's published content (src/server/publishing/content.ts), passed in by
 * the route so this component stays a pure function of its props.
 *
 * The Fragment key makes every island remount when the page changes, like a full page load on
 * the static site: the mobile menu closes, listeners are cleaned up and re-attached once.
 */
export function SiteShell({ page, content: c, children }: { page: PageMeta; content: Content; children?: ReactNode }) {
  const site = getSiteConfig(c);
  const { logo } = getBrandConfig(c);
  const contact = getContact(c);
  const nav = getNavigation(c);
  const jsonLd = structuredData(c, page);
  return (
    <Fragment key={page.key}>
      <SkipToContent />
      <TopBar contact={contact} tagline={site.tagline} />
      <Header logo={logo} contact={contact} nav={nav.main} cta={nav.cta} activeNav={page.nav} />

      <main id="main" tabIndex={-1} className={page.pageClass || undefined}>
        {page.breadcrumb.length > 0 && <PageBanner heading={page.heading} breadcrumb={page.breadcrumb} photo={page.bannerPhoto} tagline={site.tagline} />}
        {children}
      </main>

      <Footer
        site={site}
        logo={logo}
        contact={contact}
        quickLinks={nav.footerQuickLinks}
        legalLinks={nav.legalLinks}
        categories={getServiceCategories(c)}
        showLegalLinks={getLegalPublication(c).footerLinksVisible}
        showPhotoDisclosure={Object.keys(c.config.photography?.assets ?? {}).length > 0}
        year={new Date().getFullYear()}
      />
      <BackToTop />
      <RevealController />
      <NavigationLoader siteName={site.name} logo={logo} />
      {jsonLd && <JsonLd data={jsonLd} />}
    </Fragment>
  );
}
