import { RichText } from '@/components/content/RichText';
import { Photograph } from '@/components/media/Photograph';
import { SiteLink } from '@/components/navigation/SiteLink';
import { SidebarContact } from '@/components/sections/SidebarContact';
import type { PublishedArticle, SdmcConfig } from '@/config';

interface Props {
  article: PublishedArticle;
  contact: SdmcConfig['contact'];
  cta: { label: string; href: string };
}

/**
 * sdmc/src/pages/_article.html — one approved article (or a staging-only test fixture, which
 * carries a visible "Test fixture" notice). References are https only (validation) and open in a
 * new tab with an accessible hint. Always ends with the general-information disclaimer.
 */
export function ArticleDetail({ article: a, contact, cta }: Props) {
  return (
    <section className="sdmc-article" aria-label={a.title}>
      <div className="container">
        <div className="row g-5">
          <div className="col-lg-8">
            <article>
              {a.isFixture && (
                <div className="sdmc-notice sdmc-notice--warning mb-4"><i className="bi bi-exclamation-triangle" aria-hidden="true"></i><p><strong>Test fixture.</strong> This page exists only to test the article template in staging builds. It is never published.</p></div>
              )}
              <dl className="sdmc-article-meta">
                <div><dt>Category</dt><dd>{a.category}</dd></div>
                <div><dt>Published</dt><dd><time dateTime={a.date}>{a.dateDisplay}</time></dd></div>
                <div><dt>Last reviewed</dt><dd><time dateTime={a.reviewedDate}>{a.reviewedDisplay}</time></dd></div>
                {a.taxYear && <div><dt>Applicable tax year</dt><dd>{a.taxYear}</dd></div>}
                {a.reviewer && <div><dt>Reviewed by</dt><dd>{a.reviewer}</dd></div>}
              </dl>
              <p className="sdmc-article-lead">{a.excerpt}</p>
              {a.image && <div className="sdmc-section-photo mb-4"><Photograph photo={a.image} /></div>}
              <div className="sdmc-prose">
                <RichText blocks={a.body} />
              </div>
              {a.hasReferences && (
                <section className="sdmc-references" aria-labelledby="refs-title">
                  <h2 id="refs-title">Official references</h2>
                  <ul>
                    {a.references.map((r) => (
                      <li key={r.url}><a href={r.url} rel="noopener" target="_blank">{`${r.label} `}<span className="sdmc-visually-hidden">(opens in a new tab)</span><i className="bi bi-box-arrow-up-right" aria-hidden="true"></i></a></li>
                    ))}
                  </ul>
                </section>
              )}
              <div className="sdmc-notice mt-4">
                <i className="bi bi-info-circle" aria-hidden="true"></i>
                <p>{'This article provides general information only and is not professional advice for your specific situation. Rules can change; check the last-reviewed date and '}<SiteLink href={cta.href}>contact us</SiteLink>{' for advice on your circumstances.'}</p>
              </div>
            </article>
          </div>
          <aside className="col-lg-4" aria-label="Related articles and contact">
            {a.related.length > 0 && (
              <nav className="widget-categories-box" aria-labelledby="rel-art-title">
                <div className="categories-title"><h2 id="rel-art-title">Related articles</h2></div>
                <ul className="sdmc-related-articles">
                  {a.related.map((r) => (
                    <li key={r.href}><SiteLink href={r.href}>{r.title}</SiteLink><span>{`${r.category} · `}<time dateTime={r.date}>{r.dateDisplay}</time></span></li>
                  ))}
                </ul>
              </nav>
            )}
            <div className="widget-categories-thumb sdmc-on-dark">
              <div className="widget-categories-content text-center">
                <div className="widget-title2"><h2>Have a question?</h2></div>
                <p className="sdmc-sidebar-text">Talk to us about your situation.</p>
                <SidebarContact items={[
                  { icon: 'bi-telephone', href: contact.telephone.href, text: contact.telephone.display },
                  { icon: 'bi-envelope', href: contact.email.href, text: contact.email.display },
                ]} />
                <SiteLink className="sdmc-btn" href={cta.href}><i className="bi bi-calendar-check" aria-hidden="true"></i>{` ${cta.label}`}</SiteLink>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}
