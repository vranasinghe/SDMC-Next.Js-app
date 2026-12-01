import type { Content, PageMeta } from '@/config';
import { absoluteUrl } from './pageMetadata';

// build.mjs jsonLd(), ported node for node. Facts from validated config only: no ratings, no
// reviews. The homepage carries the ProfessionalService organisation, every page with a
// breadcrumb a BreadcrumbList, service pages a Service. Pages with none of these get no JSON-LD.
// Adapted: URLs are the extensionless routes (decision D-5).

export function structuredData(c: Content, page: PageMeta): Record<string, unknown> | null {
  const { site, contact } = c.config;
  const canonical = absoluteUrl(site.domain, page.route);
  const graph: Array<Record<string, unknown>> = [];

  if (page.key === 'index.html') {
    graph.push({
      '@type': 'ProfessionalService',
      '@id': `${site.domain}/#organization`,
      name: site.name,
      alternateName: site.shortName,
      url: `${site.domain}/`,
      description: site.positioning,
      telephone: contact.telephone.href.replace('tel:', ''),
      email: contact.email.display,
      address: {
        '@type': 'PostalAddress',
        streetAddress: contact.address.streetAddress,
        addressLocality: contact.address.locality,
        addressRegion: contact.address.region,
        addressCountry: contact.address.country,
      },
      areaServed: { '@type': 'Country', name: site.country },
    });
  }

  if (page.breadcrumb.length > 0) {
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: page.breadcrumb.map((b, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: b.label,
        item: b.href ? absoluteUrl(site.domain, b.href) : canonical,
      })),
    });
  }

  if (page.service) {
    graph.push({
      '@type': 'Service',
      name: page.service.name,
      serviceType: page.service.serviceType,
      description: page.service.description,
      url: canonical,
      areaServed: { '@type': 'Country', name: site.country },
      provider: { '@id': `${site.domain}/#organization`, '@type': 'ProfessionalService', name: site.name },
    });
  }

  return graph.length > 0 ? { '@context': 'https://schema.org', '@graph': graph } : null;
}
