import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { runtimeContentSecurityPolicy, securityHeaders } from '../../src/lib/security/headers.ts';
import { DEFAULT_FOCAL, REVEAL_SCRIPT, focalStyle } from '../../src/lib/security/inline.ts';

const sha = (s: string) => crypto.createHash('sha256').update(s, 'utf8').digest('base64');

describe('runtimeContentSecurityPolicy (docs/admin/06_SECURITY_REPORT.md §3)', () => {
  const csp = runtimeContentSecurityPolicy('n0nce', ['b', 'a', 'a'], ['s']);
  it('per-request nonce plus fixed hashes (deduplicated, sorted); style attributes via unsafe-hashes only', () => {
    expect(csp).toContain("script-src 'self' 'nonce-n0nce' 'sha256-a' 'sha256-b';");
    expect(csp).toContain("style-src 'self' 'unsafe-hashes' 'sha256-s';");
  });
  it('production: never unsafe-inline or unsafe-eval; frame-ancestors none; objects off; HTTPS upgrade', () => {
    expect(csp).not.toMatch(/unsafe-inline|unsafe-eval|ws:/);
    for (const d of ["default-src 'self'", "frame-ancestors 'none'", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "connect-src 'self'", "img-src 'self' data: blob:", "font-src 'self'", 'upgrade-insecure-requests']) expect(csp).toContain(d);
  });
  it('without style attributes there is no unsafe-hashes', () => {
    expect(runtimeContentSecurityPolicy('n', ['a'], [])).toContain("style-src 'self';");
  });
  it('development only adds what React Refresh needs, and never unsafe-inline', () => {
    const dev = runtimeContentSecurityPolicy('n', [], [], { development: true });
    expect(dev).toContain("'unsafe-eval'");
    expect(dev).toContain("connect-src 'self' ws:");
    expect(dev).not.toContain('unsafe-inline');
    expect(dev).not.toContain('upgrade-insecure-requests');
  });
});

describe('the only inline values the site writes itself (allowed by hash in src/proxy.ts)', () => {
  it('are constant and data-free', () => {
    expect(REVEAL_SCRIPT).toBe('document.currentScript.previousElementSibling.hidden=false');
    expect(focalStyle(DEFAULT_FOCAL)).toBe('object-position:50% 50%');
    expect(sha(focalStyle('50% 30%'))).toMatch(/^[A-Za-z0-9+/]{43}=$/);
  });
});

describe('securityHeaders (SECURITY_MIGRATION §4)', () => {
  it('the table; X-Robots-Tag on staging only; no interest-cohort', () => {
    const keys = securityHeaders(true).map((h) => h.key);
    expect(keys).toEqual(['Strict-Transport-Security', 'X-Content-Type-Options', 'Referrer-Policy', 'Permissions-Policy', 'X-Frame-Options', 'Cross-Origin-Opener-Policy']);
    expect(securityHeaders(false).find((h) => h.key === 'X-Robots-Tag')?.value).toBe('noindex, nofollow');
    expect(JSON.stringify(securityHeaders(true))).not.toContain('interest-cohort');
    expect(securityHeaders(true).find((h) => h.key === 'Strict-Transport-Security')?.value).not.toContain('preload');
  });
});
