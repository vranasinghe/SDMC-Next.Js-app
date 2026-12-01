import crypto from 'node:crypto';
import { getSessionCookie } from 'better-auth/cookies';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getStaticConfig } from '@/config';
import { SESSION_COOKIE_PREFIX } from '@/lib/auth-constants';
import { DEFAULT_FOCAL, REVEAL_SCRIPT, focalStyle } from '@/lib/security/inline';
import { runtimeContentSecurityPolicy } from '@/lib/security/headers';

// Runs before every page and API request (Node.js runtime):
//   1. a fresh CSP nonce per request (Next.js applies it to its own inline scripts);
//   2. admin areas: never indexed, never cached, and an optimistic sign-in redirect;
//   3. x-sdmc-area (site | admin) for the root layout, which loads the public stylesheets only on
//      the website. Always overwritten, so a client cannot choose it.
// The redirect is only a convenience. Real authorisation is enforced again on the server in
// every admin page, Server Action and route handler (src/server/auth/session.ts).
// The static security headers (HSTS, nosniff …) come from next.config.ts headers().

const sha256 = (s: string) => crypto.createHash('sha256').update(s, 'utf8').digest('base64');

let hashes: { scripts: string[]; styles: string[] } | undefined;
function inlineHashes() {
  if (!hashes) {
    const focals = new Set([DEFAULT_FOCAL, ...Object.values(getStaticConfig().photography?.assets ?? {}).map((p) => p.focal)]);
    hashes = { scripts: [sha256(REVEAL_SCRIPT)], styles: [...focals].map((f) => sha256(focalStyle(f))) };
  }
  return hashes;
}

const ADMIN = /^\/admin(?:\/|$)/;
const PUBLIC_ADMIN = /^\/admin\/login(?:\/|$)/;
// Draft previews: public styling (site area) but admin-only, never indexed and never cached.
const PREVIEW = /^\/preview(?:\/|$)/;

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isAdmin = ADMIN.test(pathname) || pathname.startsWith('/api/admin');

  const isPreview = PREVIEW.test(pathname);
  if (isPreview && !getSessionCookie(request, { cookiePrefix: SESSION_COOKIE_PREFIX })) {
    return NextResponse.redirect(new URL('/admin/login', request.url));
  }

  if (isAdmin && !PUBLIC_ADMIN.test(pathname) && !pathname.startsWith('/api/') && !getSessionCookie(request, { cookiePrefix: SESSION_COOKIE_PREFIX })) {
    const login = new URL('/admin/login', request.url);
    if (pathname !== '/admin') login.searchParams.set('next', pathname);
    return NextResponse.redirect(login);
  }

  const nonce = crypto.randomBytes(16).toString('base64');
  const { scripts, styles } = inlineHashes();
  const csp = runtimeContentSecurityPolicy(nonce, scripts, styles, { development: process.env.NODE_ENV === 'development' });

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('x-sdmc-area', isAdmin ? 'admin' : 'site');
  requestHeaders.set('Content-Security-Policy', csp);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set('Content-Security-Policy', csp);
  if (isAdmin || isPreview) {
    response.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
    response.headers.set('Cache-Control', 'no-store');
  }
  return response;
}

export const config = {
  // Documents and API routes. Static files (/_next/static, /assets, icons) need no nonce.
  matcher: ['/((?!_next/static|_next/image|assets/|favicon\\.ico|robots\\.txt).*)'],
};
