import { allPages } from '@/config';
import { sitemapXml } from '@/lib/seo/crawlFiles';
import { getContent } from '@/server/publishing/content';

// /sitemap.xml, generated per request from the PUBLISHED content: a newly published service or
// article appears on the next request, an unpublished one disappears. Production lists the
// indexable pages in the static site's order; staging publishes no sitemap (404).
export const dynamic = 'force-dynamic';

export async function GET(): Promise<Response> {
  const c = await getContent();
  if (!c.env.isProduction) return new Response('Not Found', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  return new Response(sitemapXml(c.config.site.domain, allPages(c)), { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'no-store' } });
}
