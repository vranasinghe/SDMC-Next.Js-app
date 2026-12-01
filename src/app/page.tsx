import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SiteShell } from '@/components/layout/SiteShell';
import { getPage } from '@/config';
import { getContent } from '@/server/publishing/content';
import { pageMetadata } from '@/lib/seo/pageMetadata';
import { HomePage } from '@/modules/home';

// Route file stays thin: page metadata from front-matter, content from the home module.
export async function generateMetadata(): Promise<Metadata> {
  const c = await getContent();
  const page = getPage(c, 'index.html');
  return page ? pageMetadata(page, c) : {};
}

export default async function Home() {
  const c = await getContent();
  const page = getPage(c, 'index.html');
  if (!page) notFound();
  return (
    <SiteShell page={page} content={c}>
      <HomePage content={c} />
    </SiteShell>
  );
}
