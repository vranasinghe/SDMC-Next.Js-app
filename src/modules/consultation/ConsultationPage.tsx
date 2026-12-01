import type { ReactNode } from 'react';
import { Photograph } from '@/components/media/Photograph';
import { FaqList } from '@/components/sections/FaqList';
import { SectionHeading } from '@/components/sections/SectionHeading';
import { SidebarContact } from '@/components/sections/SidebarContact';
import type { FaqItem, PhotoRef, SdmcConfig } from '@/config';

interface Props {
  home: SdmcConfig['home'];
  contact: SdmcConfig['contact'];
  faqs: readonly FaqItem[];
  processPhoto: PhotoRef | null;
  form: ReactNode;
}

/**
 * sdmc/src/pages/consultation.html content: the consultation form with a "what happens next"
 * sidebar and direct contact alternatives, followed by the FAQ band. No CTA band (as in the
 * static page).
 */
export function ConsultationPage({ home, contact, faqs, processPhoto, form }: Props) {
  return (
    <>
      <section className="sdmc-consultation" aria-labelledby="form-title">
        <div className="container">
          <div className="row g-5">
            <div className="col-lg-7">
              <div className="sdmc-form-panel">
                <div className="consen-section-title pb-3">
                  <p className="sdmc-kicker">Consultation request</p>
                  <h2 id="form-title">{home.form.title}</h2>
                  <p>{home.form.text}</p>
                </div>
                {form}
              </div>
            </div>
            <aside className="col-lg-5" aria-label="What happens next and other ways to contact us">
              <div className="sdmc-section-photo">{processPhoto && <Photograph photo={processPhoto} />}</div>
              <div className="sdmc-next-steps">
                <h2>What happens next</h2>
                <ol>
                  {home.process.steps.map((s, i) => (
                    <li key={s.title}><span className="sdmc-next-steps__num" aria-hidden="true">{i + 1}</span><div><h3>{s.title}</h3><p>{s.text}</p></div></li>
                  ))}
                </ol>
              </div>
              <div className="widget-categories-thumb sdmc-on-dark sdmc-contact-card">
                <div className="widget-categories-content">
                  <div className="widget-title2"><h2>Prefer to talk?</h2></div>
                  <p className="sdmc-sidebar-text">You can also reach us directly.</p>
                  <SidebarContact items={[
                    { icon: 'bi-telephone', href: contact.telephone.href, text: contact.telephone.display },
                    { icon: 'bi-phone', href: contact.mobile.href, text: contact.mobile.display },
                    { icon: 'bi-envelope', href: contact.email.href, text: contact.email.display },
                    { icon: 'bi-geo-alt', text: contact.address.singleLine },
                  ]} />
                </div>
              </div>
            </aside>
          </div>
        </div>
      </section>

      <section className="faq-area sdmc-on-dark sdmc-faq-band" aria-labelledby="faq-title">
        <div className="container">
          <div className="row justify-content-center">
            <div className="col-lg-9">
              <SectionHeading variant="white text-center pb-4" eyebrow={home.faq.eyebrow} lead={home.faq.headingLead} highlight={home.faq.headingHighlight} id="faq-title" />
              <FaqList items={faqs} />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
