import { Photograph } from '@/components/media/Photograph';
import { SiteLink } from '@/components/navigation/SiteLink';
import type { PhotoRef, SdmcConfig } from '@/config';

/** partials/cta.html — final consultation call-to-action band. */
export function CtaBand({ siteName, ctaHref, telephone, photo }: { siteName: string; ctaHref: string; telephone: SdmcConfig['contact']['telephone']; photo: PhotoRef | null }) {
  return (
    <section className="subscribe-area style-two sdmc-cta" aria-labelledby="cta-title">
      <div className="container">
        <div className="subscribe sdmc-on-dark">
          <div className="sdmc-cta-photo">{photo && <Photograph photo={photo} />}</div>
          <div className="row align-items-center g-4">
            <div className="col-lg-6">
              <div className="subscribe-title">
                <h2 id="cta-title">Let&apos;s Discuss Your Business Needs.</h2>
                {/* Single text nodes throughout (split React text nodes shift glyphs: M3_REPORT C7, M4_REPORT D2). */}
                <p className="mb-0">{`Contact ${siteName} to explore professional advisory services tailored to your requirements.`}</p>
              </div>
            </div>
            <div className="col-lg-6">
              <div className="sdmc-cta__actions">
                <SiteLink className="sdmc-btn" href={ctaHref}><i className="bi bi-calendar-check" aria-hidden="true"></i> Request a Consultation</SiteLink>
                <a className="sdmc-btn sdmc-btn--outline" href={telephone.href}><i className="bi bi-telephone" aria-hidden="true"></i>{` Call ${telephone.display}`}</a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
