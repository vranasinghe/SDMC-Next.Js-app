import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SiteShell } from '@/components/layout/SiteShell';
import { CtaBand } from '@/components/sections/CtaBand';
import { getArticleBySlug, getContact, getNavigation, getSiteConfig, getSlotPhoto, resolveArticlePage } from '@/config';
import { getContent } from '@/server/publishing/content';
import { pageMetadata } from '@/lib/seo/pageMetadata';
import { ArticleDetail } from '@/modules/knowledge-centre';

// Published (professionally approved) articles only, rendered per request from the database.
// Unpublishing an article removes it from this route (404), the Knowledge Centre and the sitemap
// on the next request. Staging-only test fixtures still require SDMC_FIXTURES=1 (refused in production).

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const c = await getContent();
  const article = getArticleBySlug(c, (await params).slug);
  return article ? pageMetadata(resolveArticlePage(c, article), c) : {};
}

export default async function ArticlePage({ params }: Params) {
  const c = await getContent();
  const article = getArticleBySlug(c, (await params).slug);
  if (!article) notFound();
  const cta = getNavigation(c).cta;
  const contact = getContact(c);
  return (
    <SiteShell page={resolveArticlePage(c, article)} content={c}>
      <ArticleDetail article={article} contact={contact} cta={{ label: cta.label, href: cta.href }} />
      <CtaBand siteName={getSiteConfig(c).name} ctaHref={cta.href} telephone={contact.telephone} photo={getSlotPhoto(c, 'cta')} />
    </SiteShell>
  );
}
