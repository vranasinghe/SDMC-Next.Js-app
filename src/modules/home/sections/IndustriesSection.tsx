import { DecorImage } from '@/components/media/DecorImage';
import { Photograph } from '@/components/media/Photograph';
import { SiteLink } from '@/components/navigation/SiteLink';
import { IndustryCard } from '@/components/sections/IndustryCard';
import { SectionHeading } from '@/components/sections/SectionHeading';
import type { Industry, PhotoRef, SdmcConfig } from '@/config';

/** 07 · Industries we serve (template: case-study-area style-three). */
export function IndustriesSection({ intro, industries, photo }: { intro: SdmcConfig['home']['industries']; industries: readonly Industry[]; photo: PhotoRef | null }) {
  return (
    <section className="case-study-area style-three" aria-labelledby="industries-title">
      <div className="container">
        <div className="row case-study-bg">
          <div className="col-lg-12">
            <SectionHeading variant="upper text-center pb-4" eyebrow={intro.eyebrow} lead={intro.headingLead} highlight={intro.headingHighlight} id="industries-title">
              <p>{intro.text}</p>
            </SectionHeading>
          </div>
          <div className="portfolio-shape" aria-hidden="true">
            <div className="port-shape-thumb rotateme"><DecorImage src="/assets/images/resource/dot-grid.png" width={174} height={174} /></div>
            <div className="port-shape-thumb2 bounce-animate2"><DecorImage src="/assets/images/resource/all-shape6.png" width={133} height={283} /></div>
          </div>
        </div>
        <div className="sdmc-section-photo">{photo && <Photograph photo={photo} />}</div>
        <div className="row g-4">
          {industries.map((ind, i) => (
            <div className="col-lg-4 col-md-6" key={ind.id}>
              <IndustryCard industry={ind} number={i + 1} />
            </div>
          ))}
        </div>
        <div className="text-center pt-5">
          <SiteLink className="sdmc-link-arrow" href="/industries">{'See how we support each segment '}<i className="bi bi-arrow-right" aria-hidden="true"></i></SiteLink>
        </div>
      </div>
    </section>
  );
}
