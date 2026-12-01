import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SiteShell } from '@/components/layout/SiteShell';
import { CtaBand } from '@/components/sections/CtaBand';
import {
  getAllServices, getContact, getNavigation, getRelatedServices, getServiceBySlug, getServiceCategories, getSiteConfig, getSlotPhoto, resolveServicePage,
} from '@/config';
import { getContent } from '@/server/publishing/content';
import { pageMetadata } from '@/lib/seo/pageMetadata';
import { ServiceDetail } from '@/modules/services';

// One route for every PUBLISHED service, rendered per request from the database (no rebuild when
// a service is published). Unknown, draft and archived slugs are not in the published content and
// return 404 through notFound().

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const c = await getContent();
  const service = getServiceBySlug(c, (await params).slug);
  return service ? pageMetadata(resolveServicePage(c, service), c) : {};
}

export default async function ServicePage({ params }: Params) {
  const c = await getContent();
  const service = getServiceBySlug(c, (await params).slug);
  const category = service && getServiceCategories(c).find((x) => x.id === service.categoryId);
  if (!service || !category) notFound();
  const contact = getContact(c);
  const cta = getNavigation(c).cta;
  return (
    <SiteShell page={resolveServicePage(c, service)} content={c}>
      <ServiceDetail
        service={service}
        category={category}
        categories={getServiceCategories(c)}
        services={getAllServices(c)}
        related={getRelatedServices(c, service.slug)}
        process={c.config.home.process}
        contact={contact}
        cta={{ label: cta.label, href: cta.href }}
      />
      <CtaBand siteName={getSiteConfig(c).name} ctaHref={cta.href} telephone={contact.telephone} photo={getSlotPhoto(c, 'cta')} />
    </SiteShell>
  );
}
