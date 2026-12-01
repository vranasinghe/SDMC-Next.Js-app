import type { Industry } from '@/config';

/** Industry segment card (homepage "Industries" grid, index.html §07). */
export function IndustryCard({ industry, number }: { industry: Industry; number: number }) {
  return (
    <article className="sdmc-industry-card wow fadeInUp" data-wow-delay={`0.${number}s`}>
      <div className="sdmc-industry-card__body">
        <span className="sdmc-industry-card__icon"><i className={`bi ${industry.icon}`} aria-hidden="true"></i></span>
        <h3>{industry.title}</h3>
        <p>{industry.summary}</p>
      </div>
    </article>
  );
}
