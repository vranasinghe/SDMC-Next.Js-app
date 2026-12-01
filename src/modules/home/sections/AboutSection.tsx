import { Photograph } from '@/components/media/Photograph';
import { SiteLink } from '@/components/navigation/SiteLink';
import { SectionHeading } from '@/components/sections/SectionHeading';
import type { PhotoRef, SdmcConfig } from '@/config';
import { toRoute } from '@/lib/routing/legacy';

/** 03 · About (template: about-area style-three). Falls back to the template image when no photograph is configured. */
export function AboutSection({ about, photo }: { about: SdmcConfig['home']['about']; photo: PhotoRef | null }) {
  return (
    <section className="about-area style-three" id="about" aria-labelledby="about-title">
      <div className="container">
        <div className="row align-items-center">
          <div className="col-lg-6"><div className="sdmc-home-editorial">{photo && <Photograph photo={photo} />}</div></div>
          <div className="col-lg-6 wow fadeInRight" data-wow-delay="0.3s">
            <SectionHeading eyebrow={about.eyebrow} lead={about.headingLead} highlight={about.headingHighlight} id="about-title">
              {about.paragraphs.map((p) => <p className="about-text1" key={p}>{p}</p>)}
            </SectionHeading>
            <div className="dreamit-icon-box">
              <div className="dreamit-icon-list">
                <ul>
                  {about.points.map((p) => <li key={p}><i className="bi bi-arrow-right-circle" aria-hidden="true"></i>{' '}<span>{p}</span></li>)}
                </ul>
              </div>
            </div>
            <div className="sdmc-section-actions">
              <SiteLink className="sdmc-btn" href={toRoute(about.cta.href)}>{`${about.cta.label} `}<i className="bi bi-arrow-right" aria-hidden="true"></i></SiteLink>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
