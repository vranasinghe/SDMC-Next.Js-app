import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SiteShell } from '@/components/layout/SiteShell';
import { CtaBand } from '@/components/sections/CtaBand';
import { getConsultants, getContact, getNavigation, getPage, getServiceCategories, getSiteConfig, getSlotPhoto } from '@/config';
import { getContent } from '@/server/publishing/content';
import { pageMetadata } from '@/lib/seo/pageMetadata';
import { AboutPage } from '@/modules/about';

const KEY = 'about.html';

export async function generateMetadata(): Promise<Metadata> {
  const c = await getContent();
  const page = getPage(c, KEY);
  return page ? pageMetadata(page, c) : {};
}

export default async function About() {
  const c = await getContent();
  const page = getPage(c, KEY);
  if (!page) notFound();
  return (
    <SiteShell page={page} content={c}>
      <AboutPage about={c.config.about} home={c.config.home} categories={getServiceCategories(c)} consultants={getConsultants(c)} photo={getSlotPhoto(c, 'about')} />
      <CtaBand siteName={getSiteConfig(c).name} ctaHref={getNavigation(c).cta.href} telephone={getContact(c).telephone} photo={getSlotPhoto(c, 'cta')} />
    </SiteShell>
  );
}
