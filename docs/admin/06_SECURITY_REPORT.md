# 06 — Security report

Scope: the SDMC website and its admin panel as one Next.js application (`sdmc-nextjs/`). This
report records the controls that are implemented, how each one is tested, and the open items.
It is a self-review by the implementer, not an independent penetration test.

## 1. Threat model (summary)

| Asset | Threat | Main controls |
|---|---|---|
| Owner account | Password guessing, session theft | Rate limiting, scrypt hashing, `HttpOnly`/`Secure`/`SameSite=Lax` cookies, 8 h idle and 24 h absolute sessions, sign out other sessions |
| Drafts and unpublished images | Disclosure before publication | Public site reads published snapshots only; `/media` serves non-public images to admins only; previews require a session |
| Public website | Defacement, stored XSS through content | Every mutation authenticated and validated; no HTML from the database; strict CSP with nonces |
| Server and storage | Malicious uploads, injection | Images decoded and re-encoded by sharp; allow-listed formats; Prisma parameterised queries; secrets only in environment variables |
| Visitors | Collection of personal data | Consultation form still sends nothing (unchanged); no analytics or third-party requests |

## 2. Authentication and sessions

- **Library:** Better Auth, called **server-side only** (`auth.api.*` from Server Actions).
  - No catch-all `/api/auth` route is mounted, so none of its HTTP endpoints exist.
  - Public sign-up is disabled (tested: `tests/db/auth.test.ts` "has no public sign-up").
  - There is no registration page and no e-mail reset page. The single Owner is created, or their
    password reset, with `npm run admin:create-owner`. That command never accepts a password as a
    command-line argument.
- **Passwords:**
  - At least 12 and at most 128 characters; no leading or trailing spaces; at least 5 distinct
    characters; must not contain the e-mail address; must not start with a common word
    (`src/server/auth/password-policy.ts`, following NIST SP 800-63B).
  - Stored as scrypt hashes in `admin_account`. Content queries never select that table.
- **Rate limiting** (`src/server/auth/rate-limit.ts`):
  - Budgets over a sliding 15-minute window: 5 failures per account and 20 per client address.
  - Keys are SHA-256 hashes, so no address is stored in clear.
  - The limit also applies to unknown accounts, so its answers reveal nothing.
  - The same budget covers the current-password check on My Account.
  - Every failure gives the same message.
- **Sessions:**
  - Database-backed with no cookie cache, so revocation takes effect immediately.
  - 8 h sliding expiry, refreshed at most hourly; an absolute 24 h limit is enforced in
    `getAdmin()`.
  - The cookie is `__Secure-sdmc.session_token` (`HttpOnly`, `Secure`, `SameSite=Lax`) in
    production.
  - Changing the password signs out every other session. My Account lists the live sessions (device,
    address, times; the token is never read) and can sign out all the others.
- **Authorisation:** every admin page, Server Action and route handler calls `requireAdmin()` or
  `getAdmin()`, which validates the session in the database. `src/proxy.ts` only redirects visitors
  without a cookie to the sign-in page; it is a convenience, not the protection. An automated check
  during the M8 review listed every exported Server Action and found that each one calls
  `requireAdmin()` before anything else. The only exception is `signInAction`, which is public by
  design.

## 3. Content-Security-Policy and headers

Pages are rendered per request, so the build-time CSP hashes of the static site cannot cover them.
`src/proxy.ts` therefore issues a **fresh nonce per request**, which Next.js applies to its own
inline scripts. It sends:

```
default-src 'self'; script-src 'self' 'nonce-…' 'sha256-<reveal script>';
style-src 'self' 'unsafe-hashes' 'sha256-<focal-point styles>'; img-src 'self' data: blob:;
font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self';
frame-ancestors 'none'; upgrade-insecure-requests
```

There is no `'unsafe-inline'` and no `'unsafe-eval'` outside `next dev`. Admin pages use CSS
Modules only. The only `style-src` hashes are the website's known focal-point declarations.

Every response also carries:
- HSTS (`max-age=31536000; includeSubDomains`);
- `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`,
  `X-Frame-Options: DENY`, `Cross-Origin-Opener-Policy`.

Admin and preview responses add `X-Robots-Tag: noindex, nofollow, noarchive` and
`Cache-Control: no-store`.

**Tests:**
- `tests/e2e/security.spec.ts` checks the headers.
- The admin and content specs collect CSP violations from the console on every admin page and
  require none.

## 4. Input validation, XSS and injection

- **Validation:** every Server Action validates its input with Zod on the server
  (`src/server/content/schemas.ts`, `lifecycle-actions.ts`). There are separate rule sets for
  drafts (incomplete allowed) and for publication (complete, references checked).
- **Slugs:** lower-case ASCII with hyphens; reserved words refused; locked once published.
- **URLs:** article references must be full `https://` addresses. Links inside article text may be
  `https://` or site paths (`/…`) only. A `javascript:` link is refused with a field
  error (tested in `admin-content.spec.ts`).
- **Article text:** articles are structured blocks rendered as React elements, so no HTML from the
  database is ever injected. The only `dangerouslySetInnerHTML` in the code base is for two fixed
  scripts: the reveal script and serialised JSON-LD. An ESLint allow-list enforces that.
- **SQL:** Prisma parameterises every query. There is no `$queryRawUnsafe` or `$executeRawUnsafe`.
- **CSRF:** Server Actions are POST-only, and Next.js rejects any whose `Origin` differs from the
  host. Journey **J16** replays a captured Save request:
  - with no session cookie — refused;
  - with a valid session but `Origin: https://attacker.example` — refused, status ≥ 400;
  - from the right origin — accepted. This control shows the refusals come from the authorisation
    checks, not a malformed request.

  The database is checked after each attempt.
- **Optimistic concurrency:** every write carries the version the editor loaded, so stale tabs
  cannot overwrite newer work.

## 5. Uploads and media

`src/server/media/process.ts`:
- **Limits:** 10 MB, at most 40 megapixels, at least 32 px on the short edge.
- **Formats:** the real format is detected from the bytes, and only JPEG, PNG and WebP are
  allowed. SVG, GIF, animated images and anything unreadable are refused.
- **Processing:** every image is decoded and **re-encoded** (largest edge 2400 px), which strips
  EXIF, GPS and other metadata. The client-supplied MIME type and file name are never trusted.
  Storage keys are random, and the original name is sanitised and only used for display.
- **Upload size limits:** the Server Action body limit and the proxy body limit are both 11 MB.
- **Delivery:** `/media/<id>/<name>` serves an image publicly only while published content uses it.
  - Public images: `Cache-Control: public, max-age=3600`.
  - Admins: `private, no-store`.
  - Everyone else gets 404.
  - Always sent: `nosniff` and `Cross-Origin-Resource-Policy: same-origin`.
- **Deletion:** an image cannot be deleted while any draft or revision uses it.
- **Tests:** `tests/unit/media.test.ts`, `tests/db/media.test.ts`, and journey **J17**, which
  rejects a script renamed `.png`, an SVG with `onload`, a GIF and an 11 MB file without creating a
  record.

## 6. Privacy

- The Activity Log stores the action, item, summary, actor name and time. It never stores
  passwords, tokens, session ids, client IP addresses, failed-sign-in e-mail addresses or form
  contents. Failed sign-ins are logged only against the real account and without the address used
  (`tests/db/auth.test.ts`).
- **The consultation form still collects and transmits nothing.** Journey **J20** and
  `interactions.spec.ts` fill it with synthetic data and require no non-GET request and no storage
  write. The CMS did not change that behaviour.
- Admin pages, previews and drafts are not indexable (`noindex` header and meta tag).
  - Staging keeps `noindex` everywhere and a `robots.txt` that disallows all.
  - Production publishes a sitemap of published content only.

## 7. Secrets and configuration

- Secrets live only in environment variables: `DATABASE_URL`, `BETTER_AUTH_SECRET` (32 or more
  random characters, checked at start-up), and S3 credentials through the standard AWS chain.
  `.env` is git-ignored. `.env.example` holds placeholders only, and
  `scripts/prepare-standalone.ts` removes any `.env` from the build output.
- The admin interface shows no database, storage or deployment settings.
- Tests use a database whose name must end in `_test`, with per-run generated Owner credentials
  (git-ignored `.data/e2e-owner.json`) and synthetic content only.

## 8. Dependency audit

`npm audit --omit=dev` (2026-12-03) reports **3 high** findings, which are one advisory:
- `effect` ≤ 3.22.0 (GHSA-7589-6fvf-x4pw, ReDoS in `Schema.TemplateLiteral`);
- it is pulled in by `@prisma/config` under the `prisma` CLI.

It affects the CLI's parsing of its own configuration during `prisma generate` and `migrate`. It
does not affect request handling: the web server uses `@prisma/client` with the `pg` adapter, not
the CLI. The only fix npm offers is downgrading to Prisma 6.12, which is a breaking change, so it
was not applied. **Action:** update `prisma` once a release depends on `effect` > 3.22.0.

## 9. Open items

| # | Item | Risk | Recommendation |
|---|---|---|---|
| S-1 | Single factor: password only | Medium | Add TOTP (Better Auth has a two-factor plugin) before go-live if the client agrees |
| S-2 | S3 storage driver is unit-tested with a fake client only | Low | Run the media tests against the real bucket during staging deployment (08 §4) |
| S-3 | Rate-limit budgets per client address depend on the host's real-IP header | Low | Set `SDMC_CLIENT_IP_HEADER` to the header the host guarantees (e.g. `cf-connecting-ip`) |
| S-4 | HSTS without `preload` | Low | Add `preload` once every subdomain serves HTTPS |
| S-5 | `effect` advisory in the Prisma CLI (GHSA-7589-6fvf-x4pw, later rated high) | ~~Low~~ | **Resolved 7 Dec 2026:** `overrides.effect = 3.22.6` in `package.json`; `npm audit --omit=dev` reports 0 (see 14_ENGINEERING_AUDIT.md) |
| S-6 | No independent penetration test | — | Commission one before handling personal data (the consultation form is still inactive) |
