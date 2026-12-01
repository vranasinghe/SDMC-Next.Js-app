import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SiteShell } from '@/components/layout/SiteShell';
import { CtaBand } from '@/components/sections/CtaBand';
import { getContact, getIndustries, getNavigation, getPage, getSiteConfig, getSlotPhoto } from '@/config';
import { getContent } from '@/server/publishing/content';
import { pageMetadata } from '@/lib/seo/pageMetadata';
import { IndustriesPage } from '@/modules/industries';

const KEY = 'industries.html';

export async function generateMetadata(): Promise<Metadata> {
  const c = await getContent();
  const page = getPage(c, KEY);
  return page ? pageMetadata(page, c) : {};
}

export default async function Industries() {
  const c = await getContent();
  const page = getPage(c, KEY);
  if (!page) notFound();
  return (
    <SiteShell page={page} content={c}>
      <IndustriesPage intro={c.config.home.industries} industries={getIndustries(c)} photo={getSlotPhoto(c, 'industries')} />
      <CtaBand siteName={getSiteConfig(c).name} ctaHref={getNavigation(c).cta.href} telephone={getContact(c).telephone} photo={getSlotPhoto(c, 'cta')} />
    </SiteShell>
  );
}
