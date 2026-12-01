import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SiteShell } from '@/components/layout/SiteShell';
import { CtaBand } from '@/components/sections/CtaBand';
import { getContact, getNavigation, getPage, getPublishedArticles, getSiteConfig, getSlotPhoto } from '@/config';
import { getContent } from '@/server/publishing/content';
import { pageMetadata } from '@/lib/seo/pageMetadata';
import { KnowledgeCentre } from '@/modules/knowledge-centre';

const KEY = 'knowledge-centre.html';

export async function generateMetadata(): Promise<Metadata> {
  const c = await getContent();
  const page = getPage(c, KEY);
  return page ? pageMetadata(page, c) : {};
}

export default async function KnowledgeCentrePage() {
  const c = await getContent();
  const page = getPage(c, KEY);
  if (!page) notFound();
  const cta = getNavigation(c).cta;
  return (
    <SiteShell page={page} content={c}>
      <KnowledgeCentre heading={c.config.home.knowledge} articles={getPublishedArticles(c)} categories={c.config.articles.categories} emptyState={c.config.articles.emptyState} ctaHref={cta.href} />
      <CtaBand siteName={getSiteConfig(c).name} ctaHref={cta.href} telephone={getContact(c).telephone} photo={getSlotPhoto(c, 'cta')} />
    </SiteShell>
  );
}
