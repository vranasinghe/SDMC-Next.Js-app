import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SiteShell } from '@/components/layout/SiteShell';
import { getContact, getLegalPublication, getPage } from '@/config';
import { getContent } from '@/server/publishing/content';
import { pageMetadata } from '@/lib/seo/pageMetadata';
import { LegalDraft } from '@/modules/legal';

// DRAFT page: rendered in staging only (see privacy-policy/page.tsx).
const KEY = 'terms.html';

export async function generateMetadata(): Promise<Metadata> {
  const c = await getContent();
  const page = getLegalPublication(c).pagesPublished ? getPage(c, KEY) : undefined;
  return page ? pageMetadata(page, c) : {};
}

export default async function Terms() {
  const c = await getContent();
  if (!getLegalPublication(c).pagesPublished) notFound();
  const page = getPage(c, KEY);
  if (!page) notFound();
  return (
    <SiteShell page={page} content={c}>
      <LegalDraft notice={c.config.legal.notice} sections={c.config.legal.terms.sections} contact={getContact(c)} />
    </SiteShell>
  );
}
