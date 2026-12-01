import { DecorImage } from '@/components/media/DecorImage';
import { Photograph } from '@/components/media/Photograph';
import { SectionHeading } from '@/components/sections/SectionHeading';
import type { PhotoRef, SdmcConfig } from '@/config';

/** 08 · Consultation process (template: process-area style-two + process-extra-area). */
export function ConsultationProcessSection({ process, photo }: { process: SdmcConfig['home']['process']; photo: PhotoRef | null }) {
  return (
    <section className="sdmc-process" aria-labelledby="process-title">
      <div className="process-area style-two sdmc-on-dark">
        <div className="container">
          <div className="row align-items-center">
            <div className="col-lg-7 col-md-6">
              <SectionHeading variant="white pb-4 pb-lg-5" eyebrow={process.eyebrow} lead={process.headingLead} highlight={process.headingHighlight} id="process-title" />
            </div>
            <div className="col-lg-5 col-md-6">
              <div className="process-text"><p>{process.text}</p></div>
            </div>
          </div>
          <div className="process-shape" aria-hidden="true">
            <div className="service-shape"><DecorImage src="/assets/images/resource/all-shape3.png" width={311} height={281} /></div>
            <div className="process-shape-thumb bounce-animate2"><DecorImage src="/assets/images/resource/all-shape6.png" width={133} height={283} /></div>
          </div>
        </div>
      </div>
      <div className="process-extra-area style-two">
        <div className="container">
          <div className="sdmc-section-photo">{photo && <Photograph photo={photo} />}</div>
          <ol className="row justify-content-center process-bg sdmc-steps">
            {process.steps.map((step, i) => (
              <li className="col-lg-4 col-sm-6" key={step.title}>
                <div className={`process-single-box2${i === process.steps.length - 1 ? ' upper' : ''}`}>
                  <div className="process-icon-thumb"><span className="sdmc-step-icon"><i className={`bi ${step.icon}`} aria-hidden="true"></i></span></div>
                  <div className="process-title">
                    <span className="sdmc-step-number">{`Step ${i + 1}`}</span>
                    <h3>{step.title}</h3>
                    <p>{step.text}</p>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
