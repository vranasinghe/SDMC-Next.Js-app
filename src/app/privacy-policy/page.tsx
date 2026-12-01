import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SiteShell } from '@/components/layout/SiteShell';
import { getContact, getLegalPublication, getPage } from '@/config';
import { getContent } from '@/server/publishing/content';
import { pageMetadata } from '@/lib/seo/pageMetadata';
import { LegalDraft } from '@/modules/legal';

// DRAFT page: rendered in staging only. In production getPage() excludes draftOnly pages and
// getLegalPublication() says unpublished, so the route is a 404 and no draft text is generated.
const KEY = 'privacy-policy.html';

export async function generateMetadata(): Promise<Metadata> {
  const c = await getContent();
  const page = getLegalPublication(c).pagesPublished ? getPage(c, KEY) : undefined;
  return page ? pageMetadata(page, c) : {};
}

export default async function PrivacyPolicy() {
  const c = await getContent();
  if (!getLegalPublication(c).pagesPublished) notFound();
  const page = getPage(c, KEY);
  if (!page) notFound();
  return (
    <SiteShell page={page} content={c}>
      <LegalDraft notice={c.config.legal.notice} sections={c.config.legal.privacy.sections} contact={getContact(c)} />
    </SiteShell>
  );
}
