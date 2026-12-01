// HTTP security headers (docs/nextjs/SECURITY_MIGRATION.md §3–§4, docs/admin/06_SECURITY_REPORT.md):
// the static table is applied by next.config.ts headers(), the per-request CSP by src/proxy.ts.
// No imports, so scripts can use it directly.

export interface HttpHeader {
  readonly key: string;
  readonly value: string;
}

/**
 * Runtime CSP for server hosting (docs/admin/06_SECURITY_REPORT.md §3). Pages are rendered per
 * request, so build-time hashes cannot cover Next.js's inline scripts any more. Instead a fresh
 * random nonce per request (set by src/proxy.ts) authorises them; Next.js reads it from the
 * request's CSP header and adds it to every script it writes. Still no 'unsafe-inline' and, in
 * production, no 'unsafe-eval'.
 *   script-src  'self' 'nonce-…' + fixed hashes (the constant RevealBeforePaint script)
 *   style-src   'self' + 'unsafe-hashes' for the known photograph focal-point style values
 * Development adds 'unsafe-eval' and ws: (React Refresh / HMR); never sent in production.
 */
export function runtimeContentSecurityPolicy(nonce: string, scriptHashes: readonly string[], styleHashes: readonly string[], { development = false }: { development?: boolean } = {}): string {
  const q = (hashes: readonly string[]) => [...new Set(hashes)].sort().map((h) => `'sha256-${h}'`);
  return [
    "default-src 'self'",
    ["script-src 'self'", `'nonce-${nonce}'`, ...q(scriptHashes), ...(development ? ["'unsafe-eval'"] : [])].join(' '),
    ["style-src 'self'", ...(styleHashes.length ? ["'unsafe-hashes'", ...q(styleHashes)] : [])].join(' '),
    "img-src 'self' data: blob:",
    "font-src 'self'",
    ["connect-src 'self'", ...(development ? ['ws:'] : [])].join(' '),
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(development ? [] : ['upgrade-insecure-requests']),
  ].join('; ');
}

/**
 * Headers sent on every response (SECURITY_MIGRATION §4). `Permissions-Policy` omits
 * `interest-cohort`: browsers removed FLoC and now log an "unrecognized feature" console error for
 * it. HSTS has no `preload` until the client confirms every subdomain serves HTTPS. Staging adds
 * `X-Robots-Tag` on top of the noindex meta tag and robots.txt Disallow.
 */
export function securityHeaders(isProduction: boolean): HttpHeader[] {
  return [
    { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
    ...(isProduction ? [] : [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }]),
  ];
}
