import type { Metadata } from 'next';
import { SiteShell } from '@/components/layout/SiteShell';
import { NotFoundContent } from '@/components/sections/NotFoundContent';
import { getPage, getStaticContent } from '@/config';
import { pageMetadata } from '@/lib/seo/pageMetadata';
import { getContent } from '@/server/publishing/content';

// Custom 404 (sdmc/src/pages/404.html) for every unmatched URL, served with HTTP status 404 (also
// for unknown, draft and archived service/article slugs). Robots: staging noindex,nofollow;
// production the page's own "noindex,follow". Its metadata depends only on static configuration.
const staticPage = getPage(getStaticContent(), '404.html');

export const metadata: Metadata = staticPage ? pageMetadata(staticPage, getStaticContent()) : {};

export default async function NotFound() {
  const c = await getContent();
  const page = getPage(c, '404.html');
  if (!page) return <NotFoundContent />;
  return (
    <SiteShell page={page} content={c}>
      <NotFoundContent />
    </SiteShell>
  );
}
