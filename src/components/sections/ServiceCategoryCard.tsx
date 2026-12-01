import { Photograph } from '@/components/media/Photograph';
import { SiteLink } from '@/components/navigation/SiteLink';
import type { ServiceCategory } from '@/config';

/** One of the six service-category cards (homepage "Our Services" grid, index.html §04). */
export function ServiceCategoryCard({ category, number }: { category: ServiceCategory; number: number }) {
  return (
    <article className="dreamit-service-box sdmc-service-card wow fadeInUp" data-wow-delay={`0.${number}s`}>
      <div className="service-box-inner">
        {category.photo && <Photograph photo={category.photo} />}
        <div className="em-service-icon1 sdmc-icon-badge"><i className={`bi ${category.icon}`} aria-hidden="true"></i></div>
        <div className="em-service-title"><h3>{category.title}</h3></div>
        <div className="service-bar"></div>
        <div className="em-service-text"><p>{category.summary}</p></div>
        <div className="service-button">
          <SiteLink href={category.href}>{'Explore Services '}<span className="sdmc-visually-hidden">{`— ${category.title}`}</span>{' '}<i className="bi bi-arrow-right" aria-hidden="true"></i></SiteLink>
        </div>
      </div>
    </article>
  );
}
