import { DecorImage } from '@/components/media/DecorImage';
import { Photograph } from '@/components/media/Photograph';
import { SiteLink } from '@/components/navigation/SiteLink';
import type { PhotoRef, SdmcConfig } from '@/config';
import { toRoute } from '@/lib/routing/legacy';

export type ExpertiseCard = SdmcConfig['home']['expertise'][number] & { photo: PhotoRef | null };

/** 02 · Three core expertise cards with hover photographs (template: feature-area). Hover is CSS-only. */
export function ExpertiseSection({ cards }: { cards: readonly ExpertiseCard[] }) {
  return (
    <section className="feature-area" aria-label="Core expertise">
      <div className="container">
        <h2 className="sdmc-visually-hidden">Core expertise</h2>
        <div className="row feature-bg">
          {cards.map((card, i) => (
            <div className="col-lg-4 col-md-6" key={card.title}>
              <SiteLink
                className={`single-feature-box sdmc-expertise-card${i === 0 ? '' : ' uppp-1'} wow fadeInUp`}
                data-wow-delay={`0.${i + 1}s`}
                href={toRoute(card.href)}
                aria-label={`Explore ${card.title} services`}
              >
                <div className="sdmc-expertise-photo" aria-hidden="true">{card.photo && <Photograph photo={card.photo} />}</div>
                <div className="feature-box-inner">
                  <div className="feature-icon1 sdmc-icon-badge"><i className={`bi ${card.icon}`} aria-hidden="true"></i></div>
                  <div className="feature-title"><h3>{card.title}</h3></div>
                  <div className="feature-text"><p>{card.text}</p></div>
                  <div className="feature-bar"></div>
                </div>
              </SiteLink>
            </div>
          ))}
          <div className="feature-shape bounce-animate2" aria-hidden="true">
            <DecorImage src="/assets/images/resource/all-shape4.png" width={133} height={280} />
          </div>
        </div>
      </div>
    </section>
  );
}
