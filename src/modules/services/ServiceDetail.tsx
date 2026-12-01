import { isUploadedPhoto, Photograph } from '@/components/media/Photograph';
import { SiteLink } from '@/components/navigation/SiteLink';
import { FaqList } from '@/components/sections/FaqList';
import type { RelatedService, SdmcConfig, Service, ServiceCategory } from '@/config';
import { ViewServiceLink } from './ServicesCatalogue';

interface Props {
  service: Service;
  category: ServiceCategory;
  categories: readonly ServiceCategory[];
  services: readonly Service[];
  related: readonly RelatedService[];
  process: SdmcConfig['home']['process'];
  contact: SdmcConfig['contact'];
  cta: { label: string; href: string };
}

/**
 * sdmc/src/pages/_service.html — ONE component renders all 11 service pages from typed content
 * (services.json + service-details.json): overview (photo or category fallback, scope
 * disclaimer), 2×2 scope, audience and benefits, consultation steps, service FAQs, sidebar
 * (all services, current page marked; contact) and related services.
 */
export function ServiceDetail({ service, category, categories, services, related, process, contact, cta }: Props) {
  return (
    <>
      <section className="service-detials-area" aria-label={service.title}>
        <div className="container">
          <div className="row g-5">
            <div className="col-lg-8 col-md-12">
              <article>
                <div className="consen-service-details-box">
                  <div className="consen-service-thumb sdmc-service-thumb">
                    {isUploadedPhoto(service.photo)
                      ? <Photograph photo={service.photo} />
                      : <span className="sdmc-service-thumb__icon"><i className={`bi ${category.icon}`} aria-hidden="true"></i></span>}
                  </div>
                  <div className="service-details-content">
                    <p className="sdmc-service-eyebrow"><SiteLink href={category.href}>{category.title}</SiteLink></p>
                    <div className="service-page-title"><h2>Service overview</h2></div>
                    <div className="serivce-details-desc">
                      {service.intro.map((p) => <p key={p}>{p}</p>)}
                    </div>
                    {service.scopeNote && (
                      <div className="sdmc-notice sdmc-service-scope-note">
                        <i className="bi bi-info-circle" aria-hidden="true"></i>
                        <p>{service.scopeNote}</p>
                      </div>
                    )}
                  </div>
                </div>

                <h2 className="sdmc-service-h2">What the service covers</h2>
                <div className="row g-4 sdmc-scope">
                  {service.scope.map((item) => (
                    <div className="col-sm-6" key={item.title}>
                      <div className="service-details-box sdmc-scope-box">
                        <span className="sdmc-scope-box__icon"><i className={`bi ${item.icon}`} aria-hidden="true"></i></span>
                        <div>
                          <div className="service-details-title"><h3>{item.title}</h3></div>
                          <div className="services-detials-desc"><p>{item.text}</p></div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="row g-4 sdmc-audience-benefits">
                  <div className="col-md-6">
                    <div className="sdmc-panel">
                      <h2 className="sdmc-service-h2">Who this service is for</h2>
                      <ul className="sdmc-ticks">
                        {service.audience.map((a) => <li key={a}><i className="bi bi-person-check" aria-hidden="true"></i><span>{a}</span></li>)}
                      </ul>
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="sdmc-panel">
                      <h2 className="sdmc-service-h2">Potential benefits</h2>
                      <div className="widget-service-details-icon">
                        {service.benefits.map((b) => <p key={b}><i className="bi bi-check-lg" aria-hidden="true"></i>{' '}<span>{b}</span></p>)}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="service-details-content pt-4">
                  <h2 className="sdmc-service-h2">How a consultation works</h2>
                  <p>{process.text}</p>
                </div>
                <ol className="row g-4 sdmc-work-steps">
                  {process.steps.map((step, i) => (
                    <li className="col-md-4" key={step.title}>
                      <div className="service-work-process-box">
                        <div className="service-work-process-number"><span aria-hidden="true">{`0${i + 1}`}</span></div>
                        <div className="service-work-process-title"><h3><span className="sdmc-visually-hidden">{`Step ${i + 1}: `}</span>{step.title}</h3></div>
                        <div className="service-work-process-desc"><p>{step.text}</p></div>
                      </div>
                    </li>
                  ))}
                </ol>

                <div className="sdmc-service-faq">
                  <h2 className="sdmc-service-h2">Frequently asked questions</h2>
                  <FaqList items={service.faqItems} />
                </div>
              </article>
            </div>

            <aside className="col-lg-4 col-md-12" aria-label="Services and contact">
              <nav className="widget-categories-box" aria-labelledby="svc-nav-title">
                <div className="categories-title"><h2 id="svc-nav-title">Our Services</h2></div>
                <div className="widget-categories-menu sdmc-service-menu">
                  {categories.map((c) => (
                    <ServiceMenuGroup key={c.id} title={c.title} services={services.filter((s) => s.categoryId === c.id)} current={service.slug} />
                  ))}
                </div>
              </nav>
              <div className="widget-categories-thumb sdmc-on-dark">
                <div className="widget-categories-content text-center">
                  <div className="widget-title2"><h2>Need this service?</h2></div>
                  <p className="sdmc-sidebar-text">Talk to us about your requirements.</p>
                  <ul className="sdmc-sidebar-contact">
                    <li><a href={contact.telephone.href}><i className="bi bi-telephone" aria-hidden="true"></i>{` ${contact.telephone.display}`}</a></li>
                    <li><a href={contact.mobile.href}><i className="bi bi-phone" aria-hidden="true"></i>{` ${contact.mobile.display}`}</a></li>
                    <li><a href={contact.email.href}><i className="bi bi-envelope" aria-hidden="true"></i>{` ${contact.email.display}`}</a></li>
                  </ul>
                  <SiteLink className="sdmc-btn" href={cta.href}><i className="bi bi-calendar-check" aria-hidden="true"></i>{` ${cta.label}`}</SiteLink>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </section>

      <section className="sdmc-related sdmc-surface-grey" aria-labelledby="related-title">
        <div className="container">
          <div className="consen-section-title text-center pb-4">
            <p className="sdmc-kicker">Explore more</p>
            <h2 id="related-title">{'Related '}<span>Services</span></h2>
          </div>
          <div className="row g-4">
            {related.map((r) => (
              <div className="col-lg-4 col-md-6" key={r.slug}>
                <article className="sdmc-card">
                  <span className="sdmc-card__icon"><i className={`bi ${r.icon}`} aria-hidden="true"></i></span>
                  <p className="sdmc-card__meta">{r.categoryTitle}</p>
                  <h3>{r.title}</h3>
                  <p>{r.summary}</p>
                  <ViewServiceLink href={r.href} title={r.title} />
                </article>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

function ServiceMenuGroup({ title, services, current }: { title: string; services: readonly Service[]; current: string }) {
  return (
    <>
      <p className="sdmc-service-menu__group">{title}</p>
      <ul>
        {services.map((s) => (
          <li key={s.slug} className={s.slug === current ? 'active' : undefined}>
            <SiteLink href={s.href} aria-current={s.slug === current ? 'page' : undefined}>{s.title}</SiteLink>
          </li>
        ))}
      </ul>
    </>
  );
}
