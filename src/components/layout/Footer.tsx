import { SiteLink } from '@/components/navigation/SiteLink';
import type { SdmcConfig, ServiceCategory } from '@/config';

interface FooterProps {
  site: SdmcConfig['site'];
  logo: SdmcConfig['brand']['logo'];
  contact: SdmcConfig['contact'];
  quickLinks: ReadonlyArray<{ label: string; href: string }>;
  legalLinks: ReadonlyArray<{ label: string; href: string }>;
  categories: readonly ServiceCategory[];
  showLegalLinks: boolean;
  showPhotoDisclosure: boolean;
  /** Build-time year (build.mjs derive(): new Date().getFullYear()). */
  year: number;
}

/** partials/footer.html (the back-to-top button that follows it is <BackToTop/>). */
export function Footer({ site, logo, contact, quickLinks, legalLinks, categories, showLegalLinks, showPhotoDisclosure, year }: FooterProps) {
  return (
    <footer className="footer-middle style-two sdmc-on-dark">
      <div className="container">
        <div className="footer-bg">
          <div className="row gy-5">
            <div className="col-lg-3 col-md-6">
              <div className="widget widgets-company-info sdmc-footer-brand">
                <SiteLink className="sdmc-footer-logo" href="/"><img src="/brand/sdmc-logo.png" alt={logo.alt} width={logo.width} height={logo.height} /></SiteLink>
                <div className="company-info-desc">
                  <p><strong className="text-white">{site.name}</strong><br />{site.footerSummary}</p>
                </div>
              </div>
            </div>
            <div className="col-lg-2 col-md-6">
              <nav className="widget widget-nav-menu" aria-labelledby="footer-quick-links">
                <h2 className="widget-title" id="footer-quick-links">Quick Links</h2>
                <ul className="footer-menu">
                  {quickLinks.map((l) => <li key={l.href}><SiteLink href={l.href}>{l.label}</SiteLink></li>)}
                </ul>
              </nav>
            </div>
            <div className="col-lg-3 col-md-6">
              <nav className="widget widget-nav-menu" aria-labelledby="footer-expertise">
                <h2 className="widget-title" id="footer-expertise">Our Expertise</h2>
                <ul className="footer-menu">
                  {categories.map((c) => <li key={c.id}><SiteLink href={c.href}>{c.title}</SiteLink></li>)}
                </ul>
              </nav>
            </div>
            <div className="col-lg-4 col-md-6">
              <div className="widget">
                <h2 className="widget-title">Contact Information</h2>
                <ul className="sdmc-footer-contact">
                  <li><i className="bi bi-geo-alt" aria-hidden="true"></i><address className="m-0">{contact.address.singleLine}</address></li>
                  {([contact.telephone, contact.mobile] as const).map((p, i) => (
                    <li key={p.href}><i className={`bi ${i === 0 ? 'bi-telephone' : 'bi-phone'}`} aria-hidden="true"></i><span><span className="sdmc-visually-hidden">{p.label}: </span><a href={p.href}>{p.display}</a></span></li>
                  ))}
                  <li><i className="bi bi-envelope" aria-hidden="true"></i><span><span className="sdmc-visually-hidden">{contact.email.label}: </span><a href={contact.email.href}>{contact.email.display}</a></span></li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="footer-bottom-area d-flex align-items-center">
        <div className="container">
          <div className="row align-items-center">
            <div className="col-md-7">
              <div className="footer-bottom-content-copy">
                {/* One text node, as in the static site (separate React text nodes rendered measurably differently). */}
                <p>{`Copyright © ${year} ${site.copyrightHolder}. All rights reserved.${site.templateCredit.show ? ` ${site.templateCredit.text}.` : ''}`}</p>
                {showPhotoDisclosure && <p className="sdmc-photo-disclosure">AI-generated photography illustrates professional activities; it does not depict SDMC staff, clients or verified premises.</p>}
              </div>
            </div>
            <div className="col-md-5">
              {showLegalLinks && (
                <ul className="sdmc-footer-legal">
                  {legalLinks.map((l) => <li key={l.href}><SiteLink href={l.href}>{l.label}</SiteLink></li>)}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
