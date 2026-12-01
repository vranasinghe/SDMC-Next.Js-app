import { Fragment } from 'react';
import type { ReactNode } from 'react';
import type { SdmcConfig } from '@/config';

interface Props {
  contact: SdmcConfig['contact'];
  formIntro: SdmcConfig['home']['form'];
  consultants: SdmcConfig['consultants']['consultants'];
  /** The consultation form (from the consultation module). */
  form: ReactNode;
}

/**
 * sdmc/src/pages/contact.html content: contact boxes (office, telephone, mobile, e-mail) and the
 * consultation request. "Open in Maps" appears only when contact.json → mapLink is set (it is
 * null until the location is verified).
 */
export function ContactPage({ contact, formIntro, consultants, form }: Props) {
  const lines = contact.address.lines;
  return (
    <>
      <section className="sdmc-contact-info" aria-labelledby="contact-info-title">
        <div className="container">
          <div className="consen-section-title upper text-center pb-5">
            <p className="sdmc-kicker">Get in Touch</p>
            <h2 id="contact-info-title">{"We're Here to "}<span>Help</span></h2>
            <p>Call, e-mail or send a consultation request. Please contact us before visiting so we can arrange a suitable time.</p>
          </div>
          <div className="row g-4">
            <div className="col-lg-3 col-md-6">
              <div className="sdmc-card sdmc-contact-box">
                <span className="sdmc-card__icon"><i className="bi bi-geo-alt" aria-hidden="true"></i></span>
                <h3>Office</h3>
                <address>{lines.map((l, i) => <Fragment key={l}>{l}{i < lines.length - 1 && <br />}</Fragment>)}</address>
                {contact.mapLink && (
                  <a className="sdmc-link-arrow" href={contact.mapLink} rel="noopener" target="_blank">{'Open in Maps '}<span className="sdmc-visually-hidden">(opens in a new tab)</span><i className="bi bi-box-arrow-up-right" aria-hidden="true"></i></a>
                )}
              </div>
            </div>
            {([['bi-telephone', contact.telephone], ['bi-phone', contact.mobile], ['bi-envelope', contact.email]] as const).map(([icon, item]) => (
              <div className="col-lg-3 col-md-6" key={item.href}>
                <div className="sdmc-card sdmc-contact-box">
                  <span className="sdmc-card__icon"><i className={`bi ${icon}`} aria-hidden="true"></i></span>
                  <h3>{item.label}</h3>
                  <p><a href={item.href}>{item.display}</a></p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="sdmc-contact-form sdmc-surface-grey" aria-labelledby="form-title">
        <div className="container">
          <div className="row g-5 align-items-start">
            <div className="col-lg-5">
              <div className="consen-section-title">
                <p className="sdmc-kicker">Send a request</p>
                <h2 id="form-title">{formIntro.title}</h2>
                <p>{formIntro.text}</p>
              </div>
              {consultants.map((c) => (
                <div className="sdmc-person" key={c.id}>
                  <span className="sdmc-person__initials" aria-hidden="true">{c.initials}</span>
                  <p><strong>{c.name}</strong><br />{c.designation}</p>
                </div>
              ))}
            </div>
            <div className="col-lg-7">
              <div className="sdmc-form-panel">{form}</div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
