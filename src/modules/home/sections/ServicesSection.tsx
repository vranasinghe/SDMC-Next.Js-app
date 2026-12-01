import { DecorImage } from '@/components/media/DecorImage';
import { SiteLink } from '@/components/navigation/SiteLink';
import { SectionHeading } from '@/components/sections/SectionHeading';
import { ServiceCategoryCard } from '@/components/sections/ServiceCategoryCard';
import type { SdmcConfig, ServiceCategory } from '@/config';
import { toRoute } from '@/lib/routing/legacy';

/** 04 · Our services: the six categories (template: service-area style-three, dark band). */
export function ServicesSection({ intro, categories }: { intro: SdmcConfig['home']['services']; categories: readonly ServiceCategory[] }) {
  return (
    <section className="service-area style-three sdmc-on-dark" id="services" aria-labelledby="services-title">
      <div className="container">
        <div className="row align-items-end pb-4">
          <div className="col-lg-7">
            <SectionHeading variant="white wow fadeInDown" wowDelay="0.3s" eyebrow={intro.eyebrow} lead={intro.headingLead} highlight={intro.headingHighlight} id="services-title" />
          </div>
          <div className="col-lg-5">
            <p className="sdmc-section-lead">{intro.text}</p>
          </div>
        </div>
        <div className="row g-4">
          {categories.map((c, i) => (
            <div className="col-lg-4 col-md-6" key={c.id}>
              <ServiceCategoryCard category={c} number={i + 1} />
            </div>
          ))}
          <div className="col-lg-12">
            <div className="service-bottom-text">
              <p>{`${intro.bottomText} `}<SiteLink href={toRoute(intro.bottomLink.href)}>{intro.bottomLink.label}</SiteLink></p>
            </div>
          </div>
        </div>
      </div>
      <div className="service-shape" aria-hidden="true"><DecorImage src="/assets/images/resource/all-shape3.png" width={311} height={281} /></div>
      <div className="service-shape1 bounce-animate2" aria-hidden="true"><DecorImage src="/assets/images/resource/all-shape6.png" width={133} height={283} /></div>
    </section>
  );
}
