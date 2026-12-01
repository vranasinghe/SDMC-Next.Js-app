import { SiteLink } from '@/components/navigation/SiteLink';
import { SectionHeading } from '@/components/sections/SectionHeading';
import type { PublishedArticle, SdmcConfig } from '@/config';
import { KnowledgeEmpty, KnowledgeFilterProvider, KnowledgeItem, KnowledgeTools } from './KnowledgeFilter';

interface Props {
  heading: SdmcConfig['home']['knowledge'];
  articles: readonly PublishedArticle[];
  categories: readonly string[];
  emptyState: SdmcConfig['articles']['emptyState'];
  ctaHref: string;
}

/**
 * sdmc/src/pages/knowledge-centre.html content. Only approved articles exist (validation) and
 * fixtures only in staging fixture builds. With none published it shows the existing empty state.
 * With articles, the search/filter tools and the "no matching articles" message are rendered
 * `hidden` (no-JS state); the KnowledgeFilter island (M7) reveals and operates them.
 */
export function KnowledgeCentre({ heading, articles, categories, emptyState, ctaHref }: Props) {
  return (
    <section className="sdmc-knowledge" aria-labelledby="kc-title">
      <div className="container">
        <div className="row align-items-end g-4 pb-4">
          <div className="col-lg-7">
            <SectionHeading eyebrow={heading.eyebrow} lead={heading.headingLead} highlight={heading.headingHighlight} id="kc-title">
              <p>Practical articles on tax, accounting, compliance and business management. Every article is reviewed before publication and lists its official references.</p>
            </SectionHeading>
          </div>
        </div>

        {articles.length > 0 ? (
          <KnowledgeFilterProvider entries={articles.map((a) => ({ slug: a.slug, category: a.category, text: `${a.title} ${a.excerpt} ${a.category}` }))}>
            <KnowledgeTools categories={categories} />
            <div className="row g-4" data-kc-grid="">
              {articles.map((a) => (
                <KnowledgeItem entry={{ slug: a.slug, category: a.category, text: `${a.title} ${a.excerpt} ${a.category}` }} key={a.slug}>
                  <article className="single-blog-box sdmc-article-card">
                    <div className="em-blog-content">
                      <p className="sdmc-article-card__meta"><span className="sdmc-article-card__cat">{a.category}</span>{' · '}<time dateTime={a.date}>{a.dateDisplay}</time></p>
                      <h3 className="sdmc-article-card__title"><SiteLink href={a.href}>{a.title}</SiteLink></h3>
                      <p>{a.excerpt}</p>
                      <SiteLink className="sdmc-link-arrow" href={a.href}>{'Read more '}<span className="sdmc-visually-hidden">{`— ${a.title}`}</span>{' '}<i className="bi bi-arrow-right" aria-hidden="true"></i></SiteLink>
                    </div>
                  </article>
                </KnowledgeItem>
              ))}
            </div>
            <KnowledgeEmpty>
              <i className="bi bi-search" aria-hidden="true"></i>
              <h3>No matching articles</h3>
              <p>{'Try a different keyword or category, or '}<SiteLink href={ctaHref}>ask us your question directly</SiteLink>.</p>
            </KnowledgeEmpty>
          </KnowledgeFilterProvider>
        ) : (
          <div className="sdmc-empty-state sdmc-knowledge-empty">
            <i className="bi bi-journal-text" aria-hidden="true"></i>
            <h3>{emptyState.title}</h3>
            <p>{emptyState.text}</p>
            <p className="sdmc-knowledge-empty__label">Planned topics</p>
            <ul className="sdmc-chips" aria-label="Planned article categories">
              {categories.map((cat) => <li key={cat}>{cat}</li>)}
            </ul>
            <div className="sdmc-section-actions justify-content-center">
              <SiteLink className="sdmc-btn" href={ctaHref}>Ask a question</SiteLink>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
