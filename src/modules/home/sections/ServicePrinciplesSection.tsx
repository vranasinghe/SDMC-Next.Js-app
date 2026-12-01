import { SectionHeading } from '@/components/sections/SectionHeading';
import type { SdmcConfig } from '@/config';

/**
 * 06 · Service principles (template: testimonial-area). Replaces the template's fabricated
 * testimonials; no reviews, ratings or client names are shown.
 */
export function ServicePrinciplesSection({ principles }: { principles: SdmcConfig['home']['principles'] }) {
  return (
    <section className="testimonial-area sdmc-on-dark" aria-labelledby="principles-title">
      <div className="container">
        <div className="row align-items-end pb-5">
          <div className="col-lg-7">
            <SectionHeading variant="white" eyebrow={principles.eyebrow} lead={principles.headingLead} highlight={principles.headingHighlight} id="principles-title" />
          </div>
          <div className="col-lg-5"><p className="sdmc-section-lead">{principles.text}</p></div>
        </div>
        <div className="row g-4">
          {principles.items.map((item, i) => (
            <div className="col-lg-4 col-md-6" key={item.title}>
              <div className="testimonial-single-box sdmc-principle wow fadeInUp" data-wow-delay={`0.${i + 1}s`}>
                <div className="testimonial-content1">
                  <span className="sdmc-principle__icon"><i className={`bi ${item.icon}`} aria-hidden="true"></i></span>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
