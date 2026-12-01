import { ConsultantCard } from '@/components/sections/ConsultantCard';
import { DecorImage } from '@/components/media/DecorImage';
import { Photograph } from '@/components/media/Photograph';
import { SiteLink } from '@/components/navigation/SiteLink';
import { SectionHeading } from '@/components/sections/SectionHeading';
import type { PhotoRef, SdmcConfig, ServiceCategory } from '@/config';

interface Props {
  about: SdmcConfig['about'];
  home: SdmcConfig['home'];
  categories: readonly ServiceCategory[];
  consultants: SdmcConfig['consultants']['consultants'];
  photo: PhotoRef | null;
}

/** sdmc/src/pages/about.html content: introduction, mission and vision, approach, commitments and expertise, consultant profile. */
export function AboutPage({ about, home, categories, consultants, photo }: Props) {
  return (
    <>
      <section className="about-area style-three" aria-labelledby="about-intro-title">
        <div className="container">
          <div className="row align-items-center">
            <div className="col-lg-6 col-md-12">
              <div className="dreamit-about-thumb mr-lg-4">
                {photo ? <Photograph photo={photo} /> : <DecorImage src="/assets/images/about/about-2.png" width={585} height={531} />}
                <div className="about-shape-thumb1 bounce-animate2" aria-hidden="true"><DecorImage src="/assets/images/about/about-badge.svg" width={499} height={254} /></div>
                <div className="about-shape-thumb3 bounce-animate4" aria-hidden="true"><DecorImage src="/assets/images/about/about-shape4.png" width={101} height={100} /></div>
              </div>
            </div>
            <div className="col-lg-6 col-md-12">
              <SectionHeading eyebrow={about.intro.eyebrow} lead={about.intro.headingLead} highlight={about.intro.headingHighlight} id="about-intro-title">
                {about.intro.paragraphs.map((p) => <p className="about-text1" key={p}>{p}</p>)}
              </SectionHeading>
              <div className="dreamit-icon-list">
                <ul>
                  {home.about.points.map((p) => <li key={p}><i className="bi bi-arrow-right-circle" aria-hidden="true"></i>{' '}<span>{p}</span></li>)}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="sdmc-mission sdmc-on-dark" aria-label="Mission and vision">
        <div className="container">
          <div className="row g-4">
            <div className="col-md-6">
              <div className="sdmc-mission__card">
                <i className="bi bi-compass" aria-hidden="true"></i>
                <h2>Our Mission</h2>
                <p>{about.mission.text}</p>
              </div>
            </div>
            <div className="col-md-6">
              <div className="sdmc-mission__card">
                <i className="bi bi-binoculars" aria-hidden="true"></i>
                <h2>Our Vision</h2>
                <p>{about.vision.text}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="sdmc-approach" aria-labelledby="approach-title">
        <div className="container">
          <SectionHeading variant="upper text-center pb-5" eyebrow={about.approach.eyebrow} lead={about.approach.headingLead} highlight={about.approach.headingHighlight} id="approach-title" />
          <ol className="row g-4 sdmc-approach__list">
            {about.approach.steps.map((s) => (
              <li className="col-lg-3 col-md-6" key={s.title}>
                <div className="sdmc-card">
                  <span className="sdmc-card__icon"><i className={`bi ${s.icon}`} aria-hidden="true"></i></span>
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="why-choose-us-area" aria-labelledby="commit-title">
        <div className="container">
          <div className="row align-items-center g-5">
            <div className="col-lg-6">
              <SectionHeading eyebrow={home.whyChoose.eyebrow} lead={home.whyChoose.headingLead} highlight={home.whyChoose.headingHighlight} id="commit-title">
                <p className="choose-text1">{home.whyChoose.text}</p>
              </SectionHeading>
              <ul className="sdmc-commitments">
                {home.whyChoose.items.map((item) => (
                  <li key={item.title}><i className="bi bi-check2-circle" aria-hidden="true"></i><div><h3>{item.title}</h3><p>{item.text}</p></div></li>
                ))}
              </ul>
            </div>
            <div className="col-lg-6">
              <h2 className="h4 sdmc-expertise-title">{`${about.expertise.headingLead} ${about.expertise.headingHighlight}`}</h2>
              <ul className="sdmc-expertise-list">
                {categories.map((c) => (
                  <li key={c.id}>
                    <SiteLink href={c.href}>
                      <span className="sdmc-expertise-list__icon"><i className={`bi ${c.icon}`} aria-hidden="true"></i></span>
                      <span><strong>{c.title}</strong><small>{c.countLabel}</small></span>
                      <i className="bi bi-arrow-right" aria-hidden="true"></i>
                    </SiteLink>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section className="team_area sdmc-about-team" id="consultants" aria-labelledby="team-title">
        <div className="container">
          <SectionHeading variant="upper text-center pb-5" eyebrow={about.team.eyebrow} lead={about.team.headingLead} highlight={about.team.headingHighlight} id="team-title">
            <p>{about.team.text}</p>
          </SectionHeading>
          <div className="row justify-content-center">
            {consultants.map((c) => <div className="col-lg-4 col-sm-8" key={c.id}><ConsultantCard consultant={c} /></div>)}
          </div>
        </div>
      </section>
    </>
  );
}
