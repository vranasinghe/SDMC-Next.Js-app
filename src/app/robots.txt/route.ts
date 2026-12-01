import { getStaticConfig } from '@/config';
import { getEnv } from '@/lib/env';
import { robotsTxt } from '@/lib/seo/crawlFiles';

// /robots.txt from static configuration only. A route handler instead of the robots.ts convention
// so the file is byte-identical to the static site's (the convention writes "User-Agent").
// Admin pages are kept out of search engines by `X-Robots-Tag: noindex` and a noindex meta tag
// (not by Disallow, which would stop crawlers from ever seeing the noindex); staging disallows all.
// Read per request: staging or production is decided by the server's environment, not at build time.
export const dynamic = 'force-dynamic';

export function GET(): Response {
  return new Response(robotsTxt(getStaticConfig().site.domain, getEnv().isProduction), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
