import { Photograph } from '@/components/media/Photograph';
import { SiteLink } from '@/components/navigation/SiteLink';
import { SectionHeading } from '@/components/sections/SectionHeading';
import type { Industry, PhotoRef, SdmcConfig } from '@/config';

/** sdmc/src/pages/industries.html content: intro and one row per client segment (id = anchor) with its related services. */
export function IndustriesPage({ intro, industries, photo }: { intro: SdmcConfig['home']['industries']; industries: readonly Industry[]; photo: PhotoRef | null }) {
  return (
    <>
      <section className="sdmc-page-intro" aria-labelledby="ind-intro-title">
        <div className="container">
          <SectionHeading variant="upper text-center" eyebrow={intro.eyebrow} lead={intro.headingLead} highlight={intro.headingHighlight} id="ind-intro-title">
            <p>{intro.text}</p>
          </SectionHeading>
        </div>
      </section>

      <div className="container"><div className="sdmc-section-photo">{photo && <Photograph photo={photo} />}</div></div>
      <section className="sdmc-industry-list" aria-label="Client segments">
        <div className="container">
          {industries.map((ind) => (
            <article className="sdmc-industry-row" id={ind.id} key={ind.id}>
              <div className="sdmc-industry-row__body">
                <span className="sdmc-industry-card__icon"><i className={`bi ${ind.icon}`} aria-hidden="true"></i></span>
                <h2>{ind.title}</h2>
                <p className="sdmc-industry-row__lead">{ind.summary}</p>
                <p>{ind.text}</p>
                <h3 className="sdmc-industry-row__label">Relevant services</h3>
                <ul className="sdmc-industry-row__services">
                  {ind.relatedServices.map((s) => (
                    <li key={s.slug}><SiteLink href={s.href}>{`${s.title} `}<i className="bi bi-arrow-right" aria-hidden="true"></i></SiteLink></li>
                  ))}
                </ul>
              </div>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}
