import { SiteLink } from '@/components/navigation/SiteLink';
import { SectionHeading } from '@/components/sections/SectionHeading';
import type { PublishedArticle, SdmcConfig } from '@/config';
import { toRoute } from '@/lib/routing/legacy';

interface Props {
  heading: SdmcConfig['home']['knowledge'];
  articles: readonly PublishedArticle[];
  emptyState: SdmcConfig['articles']['emptyState'];
  plannedCategories: readonly string[];
}

/**
 * 12 · Knowledge Centre teaser (template: blog-area style-two). Lists approved articles; with
 * none published (today) it shows the existing empty state with the planned topics. No demo
 * articles are ever created.
 */
export function KnowledgeCentreSection({ heading, articles, emptyState, plannedCategories }: Props) {
  return (
    <section className="blog-area style-two" aria-labelledby="knowledge-title">
      <div className="container">
        <div className="row align-items-end pb-5">
          <div className="col-lg-7 col-md-7">
            <SectionHeading eyebrow={heading.eyebrow} lead={heading.headingLead} highlight={heading.headingHighlight} id="knowledge-title" />
          </div>
          <div className="col-lg-5 col-md-5 text-md-end">
            <SiteLink className="sdmc-btn sdmc-btn--outline" href={toRoute(heading.cta.href)}>{`${heading.cta.label} `}<i className="bi bi-arrow-right" aria-hidden="true"></i></SiteLink>
          </div>
        </div>
        {articles.length > 0 ? (
          <div className="row g-4">
            {articles.map((a) => (
              <div className="col-lg-4 col-md-6" key={a.slug}>
                <article className="single-blog-box">
                  <div className="em-blog-content">
                    <p className="meta-blog-text">{`${a.category} · `}<time dateTime={a.date}>{a.dateDisplay}</time></p>
                    <h3 className="em-blog-title"><SiteLink href={a.href}>{a.title}</SiteLink></h3>
                    <p>{a.excerpt}</p>
                  </div>
                </article>
              </div>
            ))}
          </div>
        ) : (
          <div className="sdmc-empty-state sdmc-knowledge-empty">
            <i className="bi bi-journal-text" aria-hidden="true"></i>
            <h3>{emptyState.title}</h3>
            <p>{emptyState.text}</p>
            <p className="sdmc-knowledge-empty__label">Planned topics</p>
            <ul className="sdmc-chips" aria-label="Planned article categories">
              {plannedCategories.map((c) => <li key={c}>{c}</li>)}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
