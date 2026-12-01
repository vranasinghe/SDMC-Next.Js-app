import { Photograph } from '@/components/media/Photograph';
import { SiteLink } from '@/components/navigation/SiteLink';
import { SectionHeading } from '@/components/sections/SectionHeading';
import type { SdmcConfig, Service, ServiceCategory } from '@/config';
import { CategoryFilterButtons, CategoryFilterProvider, CategoryFilterStatus, FilterableCategory } from './CategoryFilter';

interface Props {
  intro: SdmcConfig['home']['services'];
  categories: readonly ServiceCategory[];
  services: readonly Service[];
  ctaHref: string;
}

/**
 * sdmc/src/pages/services.html content: intro, category filter and one section per category.
 * The filter group is rendered `hidden` with "All services" pressed, exactly like the static
 * site without JavaScript; the CategoryFilter island (M7) reveals and operates it. Tiles and
 * category heads stay server-rendered inside the client section wrappers.
 */
export function ServicesCatalogue({ intro, categories, services, ctaHref }: Props) {
  const counts = Object.fromEntries(categories.map((c) => [c.id, services.filter((s) => s.categoryId === c.id).length]));
  return (
    <CategoryFilterProvider counts={counts}>
      <section className="sdmc-services-intro" aria-labelledby="services-intro-title">
        <div className="container">
          <div className="row align-items-end g-4">
            <div className="col-lg-7">
              <SectionHeading eyebrow={intro.eyebrow} lead={intro.headingLead} highlight={intro.headingHighlight} id="services-intro-title">
                <p>{`${intro.text} We offer ${services.length} services across ${categories.length} areas of expertise.`}</p>
              </SectionHeading>
            </div>
            <div className="col-lg-5">
              <p className="sdmc-section-lead mb-0">{'Not sure which service fits? '}<SiteLink href={ctaHref}>Request a consultation</SiteLink>{' and we will guide you.'}</p>
            </div>
          </div>
          <CategoryFilterButtons categories={categories.map((c) => ({ id: c.id, short: c.short }))} />
          <CategoryFilterStatus />
        </div>
      </section>

      {categories.map((c, i) => (
        <FilterableCategory id={c.id} first={i === 0} key={c.id}>
          <div className="container">
            <div className="sdmc-service-category__head">
              {c.photo && <Photograph photo={c.photo} />}
              <span className="sdmc-service-category__icon"><i className={`bi ${c.icon}`} aria-hidden="true"></i></span>
              <div>
                <p className="sdmc-service-category__count">{c.countLabel}</p>
                <h2 id={`cat-${c.id}-title`}>{c.title}</h2>
                <p>{c.summary}</p>
              </div>
            </div>
            <div className="row g-4">
              {services.filter((s) => s.categoryId === c.id).map((s) => (
                <div className="col-lg-4 col-md-6" key={s.slug}>
                  <article className="sdmc-card sdmc-service-tile">
                    <span className="sdmc-service-tile__number" aria-hidden="true">{s.number}</span>
                    <h3>{s.title}</h3>
                    <p>{s.summary}</p>
                    <ViewServiceLink href={s.href} title={s.title} />
                  </article>
                </div>
              ))}
            </div>
          </div>
        </FilterableCategory>
      ))}
    </CategoryFilterProvider>
  );
}

/** "View service — {title} →" link used by service tiles and related-service cards. */
export function ViewServiceLink({ href, title }: { href: string; title: string }) {
  return (
    <SiteLink className="sdmc-link-arrow" href={href}>{'View service '}<span className="sdmc-visually-hidden">{`— ${title}`}</span>{' '}<i className="bi bi-arrow-right" aria-hidden="true"></i></SiteLink>
  );
}
