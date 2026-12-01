// npm run verify:staging -- <https://staging-url> — checks a DEPLOYED staging site against what the
// local tests can only emulate (M10; RISK_REGISTER R-15, R-20; findings F-M9-1, F-M10-1), for the
// server-hosted site (docs/admin/08_DEPLOYMENT_GUIDE.md). Read-only: GET requests only, no form submissions.
//
//   1. Access protection: without credentials the site must NOT be served (an access proxy such as
//      Cloudflare Access answers with a redirect to its login host, or 401/403).
//   2. With credentials, for every published page: 200; the security header table; EXACTLY ONE
//      Content-Security-Policy with a per-request nonce that every inline script of the page carries
//      (or a listed hash); no X-Powered-By.
//   3. Unknown URL → status 404 with the 404 page; a wrong-case URL → 404
//      (case-sensitive paths); robots.txt = Disallow; no sitemap.xml (staging).
//   4. Every legacy .html URL → ends at its route in one hop.
//
// Credentials for a Cloudflare Access service token, given ONLY through environment variables set
// by the repository owner (never on the command line, never written anywhere):
//   CF_ACCESS_CLIENT_ID, CF_ACCESS_CLIENT_SECRET
// Without them only check 1 runs. `--expect-public` is for a dry run against a local server.
import crypto from 'node:crypto';
import { allPages } from '../src/config/pages.ts';
import { loadConfig, readFixtureArticles } from '../src/config/load.ts';
import { buildContent } from '../src/config/repositories.ts';
import { parseEnv } from '../src/lib/env.ts';
import { legacyRedirects } from '../src/lib/routing/redirects.ts';
import { robotsTxt } from '../src/lib/seo/crawlFiles.ts';
import { securityHeaders } from '../src/lib/security/headers.ts';

const args = process.argv.slice(2);
const base = (args.find((a) => /^https?:\/\//.test(a)) ?? '').replace(/\/$/, '');
const expectPublic = args.includes('--expect-public');
if (!base) { console.error('usage: npm run verify:staging -- <https://staging-host> [--expect-public]'); process.exit(2); }

// The pages of the static configuration (database content may add articles; they are not required here).
const env = parseEnv(process.env);
const { config } = loadConfig();
const content = buildContent(config, env, env.fixtures ? readFixtureArticles(undefined, config.articles.categories) : []);
const pages = allPages(content);
if (content.env.isProduction) { console.error('verify:staging checks a STAGING deployment: run it without SDMC_ENV=production'); process.exit(2); }
const id = process.env.CF_ACCESS_CLIENT_ID;
const secret = process.env.CF_ACCESS_CLIENT_SECRET;
const auth: Record<string, string> = id && secret ? { 'CF-Access-Client-Id': id, 'CF-Access-Client-Secret': secret } : {};
const results: Array<[string, boolean, string]> = [];
const check = (name: string, ok: boolean, detail = '') => { results.push([name, ok, detail]); };
const get = (path: string, withAuth = true) => fetch(base + path, { redirect: 'manual', headers: withAuth ? auth : {} });
const sha = (s: string) => crypto.createHash('sha256').update(s, 'utf8').digest('base64');
/** Inline scripts (not JSON-LD) as served: their attributes and the hash of their text. */
const inlineScripts = (html: string) => [...html.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/g)]
  .filter((m) => !/application\/ld\+json/.test(m[1] ?? ''))
  .map((m) => ({ attrs: m[1] ?? '', hash: sha(m[2] ?? '') }));

// 1. protection
{
  const r = await get('/', false);
  const loc = r.headers.get('location') ?? '';
  const protectedOk = r.status === 401 || r.status === 403 || ((r.status === 302 || r.status === 303) && !loc.startsWith('/') && !loc.startsWith(base));
  if (expectPublic) check('access protection (skipped: --expect-public)', r.status === 200, `status ${r.status}`);
  else check('without credentials the site is not served (Access login redirect or 401/403)', protectedOk, `status ${r.status}${loc ? ` → ${loc.slice(0, 80)}` : ''}`);
}

if (expectPublic || Object.keys(auth).length) {
  // 2. pages
  for (const p of pages.filter((x) => x.key !== '404.html')) {
    const r = await get(p.route);
    const html = await r.text();
    const problems: string[] = [];
    if (r.status !== 200) problems.push(`status ${r.status}`);
    for (const { key, value } of securityHeaders(false)) if (r.headers.get(key) !== value) problems.push(`${key}: ${r.headers.get(key)}`);
    const csp = r.headers.get('content-security-policy') ?? '';
    if ((csp.match(/default-src/g) ?? []).length !== 1) problems.push(`expected exactly one CSP, got ${(csp.match(/default-src/g) ?? []).length}`);
    const nonce = /'nonce-([^']+)'/.exec(csp)?.[1];
    if (!nonce) problems.push('CSP without a nonce');
    for (const sc of inlineScripts(html)) if (!(nonce && sc.attrs.includes(`nonce="${nonce}"`)) && !csp.includes(`'sha256-${sc.hash}'`)) problems.push(`inline script sha256-${sc.hash.slice(0, 10)}… neither nonced nor hashed`);
    if (r.headers.get('x-powered-by')) problems.push('X-Powered-By present');
    check(`page ${p.route}`, problems.length === 0, problems.join('; '));
  }
  // 3. 404, case, robots, sitemap
  {
    const r = await get('/this-page-does-not-exist-m10');
    const html = await r.text();
    check('unknown URL → 404 with the 404 page and a CSP header', r.status === 404 && html.includes('sdmc-404-page') && !!r.headers.get('content-security-policy'), `status ${r.status}`);
    const wrongCase = await get('/About');
    check('paths are case-sensitive (/About → 404)', wrongCase.status === 404, `status ${wrongCase.status}`);
    const robots = await get('/robots.txt');
    check('robots.txt disallows everything (staging)', robots.status === 200 && (await robots.text()) === robotsTxt(content.config.site.domain, false), `status ${robots.status}`);
    const sitemap = await get('/sitemap.xml');
    check('no sitemap.xml on staging', sitemap.status === 404, `status ${sitemap.status}`);
  }
  // 4. legacy redirects
  for (const { source, destination } of legacyRedirects(pages)) {
    const r = await get(source);
    const loc = r.headers.get('location') ?? '';
    const target = loc.startsWith('http') ? new URL(loc).pathname : loc;
    check(`legacy ${source} → ${destination} in one hop`, [301, 308].includes(r.status) && target === destination, `status ${r.status} → ${loc}`);
  }
} else {
  console.log('\n(no CF_ACCESS_CLIENT_ID / CF_ACCESS_CLIENT_SECRET in the environment: only the protection check ran)');
}

const w = Math.max(...results.map(([n]) => n.length));
for (const [n, ok, d] of results) console.log(`${ok ? 'PASS' : 'FAIL'}  ${n.padEnd(w)}  ${ok ? '' : d}`);
const failed = results.filter(([, ok]) => !ok).length;
console.log(`\n${results.length - failed}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);
