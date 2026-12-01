import { SiteLink } from '@/components/navigation/SiteLink';

/** sdmc/src/pages/404.html content (dark section, gold code, helpful links). */
export function NotFoundContent() {
  return (
    <section className="sdmc-404 sdmc-on-dark" aria-labelledby="nf-title">
      <div className="container">
        <div className="row justify-content-center text-center">
          <div className="col-lg-8">
            <p className="sdmc-404__code" aria-hidden="true">404</p>
            <h1 id="nf-title">Page Not Found</h1>
            <p className="sdmc-404__text">Sorry, the page you are looking for does not exist or may have moved. These links may help:</p>
            <div className="sdmc-404__actions">
              <SiteLink className="sdmc-btn" href="/"><i className="bi bi-house" aria-hidden="true"></i> Go to the homepage</SiteLink>
              <SiteLink className="sdmc-btn sdmc-btn--outline" href="/services">Our Services</SiteLink>
              <SiteLink className="sdmc-btn sdmc-btn--outline" href="/contact">Contact Us</SiteLink>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
