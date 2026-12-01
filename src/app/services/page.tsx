import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SiteShell } from '@/components/layout/SiteShell';
import { CtaBand } from '@/components/sections/CtaBand';
import { getAllServices, getContact, getNavigation, getPage, getServiceCategories, getSiteConfig, getSlotPhoto } from '@/config';
import { getContent } from '@/server/publishing/content';
import { pageMetadata } from '@/lib/seo/pageMetadata';
import { ServicesCatalogue } from '@/modules/services';

const KEY = 'services.html';

export async function generateMetadata(): Promise<Metadata> {
  const c = await getContent();
  const page = getPage(c, KEY);
  return page ? pageMetadata(page, c) : {};
}

export default async function ServicesPage() {
  const c = await getContent();
  const page = getPage(c, KEY);
  if (!page) notFound();
  const contact = getContact(c);
  const cta = getNavigation(c).cta;
  return (
    <SiteShell page={page} content={c}>
      <ServicesCatalogue intro={c.config.home.services} categories={getServiceCategories(c)} services={getAllServices(c)} ctaHref={cta.href} />
      <CtaBand siteName={getSiteConfig(c).name} ctaHref={cta.href} telephone={contact.telephone} photo={getSlotPhoto(c, 'cta')} />
    </SiteShell>
  );
}
