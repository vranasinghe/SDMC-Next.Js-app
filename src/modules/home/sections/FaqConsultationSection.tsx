import type { ReactNode } from 'react';
import { DecorImage } from '@/components/media/DecorImage';
import { Photograph } from '@/components/media/Photograph';
import { FaqList } from '@/components/sections/FaqList';
import { SectionHeading } from '@/components/sections/SectionHeading';
import type { FaqItem, PhotoRef, SdmcConfig } from '@/config';

/**
 * 10 + 11 · FAQ and consultation request. Two logical sections that share ONE container in the
 * static site (template: faq-area, side by side); the composition is preserved exactly.
 */
export function FaqConsultationSection({ faq, form }: { faq: ReactNode; form: ReactNode }) {
  return (
    <section className="faq-area sdmc-on-dark" id="consultation" aria-label="Frequently asked questions and consultation request">
      <div className="container">
        <div className="row g-5">
          {faq}
          {form}
        </div>
      </div>
      <div className="form-shape" aria-hidden="true">
        <div className="testi-shape-thumb"><DecorImage src="/assets/images/resource/all-shape5.png" width={309} height={281} /></div>
      </div>
    </section>
  );
}

/** 10 · FAQ column. */
export function FAQSection({ heading, items, photo }: { heading: SdmcConfig['home']['faq']; items: readonly FaqItem[]; photo: PhotoRef | null }) {
  return (
    <div className="col-lg-6">
      <div className="tab_container">
        <SectionHeading variant="white pb-4" eyebrow={heading.eyebrow} lead={heading.headingLead} highlight={heading.headingHighlight} id="faq-title" />
        <FaqList items={items} />
        <div className="sdmc-faq-photo">{photo && <Photograph photo={photo} />}</div>
      </div>
    </div>
  );
}

/** 11 · Consultation request column. */
export function ConsultationFormSection({ intro, children }: { intro: SdmcConfig['home']['form']; children: ReactNode }) {
  return (
    <div className="col-lg-6">
      <div className="contract-form-bg sdmc-form-card">
        <div className="contact-form-title">
          <h2 id="form-title">{intro.title}</h2>
          <p>{intro.text}</p>
        </div>
        {children}
      </div>
    </div>
  );
}
