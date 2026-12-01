import type { SdmcConfig } from '@/config';

interface Props {
  notice: string;
  sections: SdmcConfig['legal']['privacy']['sections'];
  contact: SdmcConfig['contact'];
}

/**
 * sdmc/src/pages/privacy-policy.html and terms.html: DRAFT outlines (section headings + guidance),
 * clearly marked as not legally binding. These pages are published only in staging; the routes
 * return 404 in production (getLegalPublication), as the static build skips them there.
 */
export function LegalDraft({ notice, sections, contact }: Props) {
  return (
    <section className="sdmc-legal" aria-labelledby="legal-title">
      <div className="container">
        <div className="row justify-content-center">
          <div className="col-lg-9">
            <div className="sdmc-notice sdmc-notice--warning mb-5" role="note">
              <i className="bi bi-exclamation-triangle" aria-hidden="true"></i>
              <p><strong>Draft.</strong>{` ${notice}`}</p>
            </div>
            <h2 id="legal-title" className="sdmc-visually-hidden">Outline</h2>
            <ol className="sdmc-legal__outline">
              {sections.map((s) => (
                <li key={s.heading}>
                  <h3>{s.heading}</h3>
                  <p className="sdmc-legal__guide"><span className="sdmc-legal__tag">To be completed after review</span>{` ${s.guide}`}</p>
                </li>
              ))}
            </ol>
            <p className="sdmc-legal__contact">{'Questions: '}<a href={contact.email.href}>{contact.email.display}</a>{' · '}<a href={contact.telephone.href}>{contact.telephone.display}</a></p>
          </div>
        </div>
      </div>
    </section>
  );
}
