# 04 — Web technologies

**Score: 8.5 / 10** · Evidence: black-box HTTP checks, e2e suites, code review. Lighthouse and axe: NOT VERIFIED (not installed).

## 3.1 Frontend engineering

| Area | Assessment | Evidence | Status |
|---|---|---|---|
| Rendering model | Server Components by default; 31 of 121 `.tsx` files are client components (navigation, filters, forms, editors) | `grep "'use client'"` | VERIFIED (count) |
| Hydration | e2e asserts no hydration warnings or console errors per page | `tests/e2e/shell.spec.ts:34` (passed) | VERIFIED PASS |
| Semantic HTML and landmarks | `lang` from site config (`src/app/layout.tsx:44`); role-based queries throughout e2e (`getByRole`) | e2e | VERIFIED PASS (indirect) |
| Images | Responsive `srcset`/`sizes` (`Photograph.tsx:20-21`); all 8 `<img>` tags have `alt` (decorative ones `alt=""`) | code scan | VERIFIED PASS |
| Forms | Labelled fields, client validation that mirrors the server, focus moves to the first error | `tests/e2e/interactions.spec.ts:91-97` | VERIFIED PASS |
| Loading states | Branded navigation loader (`NavigationLoader.tsx`); `loading.tsx` deliberately avoided so 404s keep their status | code + 5 component tests | VERIFIED PASS |
| Error states | **No `error.tsx` / `global-error.tsx`.** A server error (e.g. the Supabase pool exhaustion seen in production) shows Next's generic "Application error" page with no branding or guidance | `find src/app -name error.tsx` → none | VERIFIED FAIL (WT-1) |
| Responsive design | Admin pages tested at phone, tablet, desktop widths without horizontal scrolling | `admin-content.spec.ts` "fits phone, tablet and desktop" | VERIFIED PASS |
| Accessibility tooling | Keyboard and focus assertions exist (7 spec files); no automated axe or contrast scan | `toBeFocused()` in 3 specs | PARTIALLY IMPLEMENTED |
| Browser compatibility | e2e in Edge (Chromium), Firefox, WebKit in CI | CI on PR #4: all pass | VERIFIED PASS (CI) |

## 3.2 Client-server architecture

- **Trust boundary:** the browser is never trusted. Every mutation is a Server Action that
  re-authenticates (`requireAdmin()`) and re-validates (Zod). Client validation only improves UX.
- **Serialisation:** Server Action results are plain typed objects (`{ ok, version, errors }`).
  The published content travels as validated JSON snapshots.
- **Timeouts:** database connections time out after 10 s (PR #4). There are no outbound HTTP calls
  at request time, so retry and cancellation policies are not applicable, except the S3 SDK
  defaults for storage.
- **Caching:** public HTML is `private, no-store` (dynamic per request, nonce CSP). Public images
  are `public, max-age=3600` with an ETag and 304 support; private images are `no-store`
  (`src/app/media/[id]/[name]/route.ts`).

## 3.3 HTTP fundamentals (verified on the local production build and the live site)

| Check | Result |
|---|---|
| Unknown page | 404 (local and live) |
| Admin without session | 307 → `/admin/login?next=…` |
| Forged session cookie | 307 → login |
| Unknown or traversal media path | 404 |
| Forged Server Action (`POST /` with `Next-Action`) | 400 |
| HSTS | `max-age=31536000; includeSubDomains` (no `preload`) |
| CSP | `default-src 'self'; script-src 'self' 'nonce-…'` (per request) |
| `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, `COOP` | present |
| Staging | `X-Robots-Tag: noindex, nofollow`; `robots.txt` disallows all |

CORS, WebSockets and SSE are **not applicable**: there is no cross-origin API and no real-time feature.

## 3.4 API inventory

The application has no REST API. Its surface is route handlers plus Server Actions.

| Endpoint | Method | Purpose | Authentication | Authorisation | Validation | Test status | Findings |
|---|---|---|---|---|---|---|---|
| `/media/[id]/[name]` | GET | Serve uploaded images | Optional session | Public only if used by live content; otherwise Owner only | id regex `^[a-z0-9]{8,40}$` | db + e2e + black-box | 404 for anything not visible (no enumeration); ETag/304 |
| `/robots.txt` | GET | Crawl rules | none | — | — | e2e `seo.spec.ts` | Staging disallows all |
| `/sitemap.xml` | GET | Published pages | none | — | — | e2e | 404 on staging by design |
| Server Action `signInAction` | POST | Sign in | none | — | Zod + rate limit | e2e `admin.spec.ts` | Generic error message (no account enumeration) |
| Server Action `signOutAction` | POST | Sign out | session | — | — | e2e | — |
| 26 admin Server Actions | POST | CRUD, lifecycle, media, account | session | `requireAdmin()` | Zod per content type; optimistic versions | db + e2e | Typed results; conflicts reported |
| `/preview/[type]/[id]` | GET (page) | Draft preview | session | `getAdmin()` | type allow-list | e2e | 307/404 without a session |

There is no API documentation beyond the guides. That is acceptable, because no external client
consumes the actions.

## 3.5 Web security (summary; details in 09)

Verified sound: broken access control (none found), XSS (two allow-listed `dangerouslySetInnerHTML`,
JSON-LD escapes `<`), CSRF (Server Actions with Origin check, `SameSite=Lax`), SQL injection (no
unsafe raw SQL), uploads (re-encoded, type from bytes, size and pixel limits), path traversal (id
regex, storage keys server-generated), open redirect (`safeAdminPath`, unit-tested), secrets (none
committed). SSRF and JWT misuse are **not applicable** (no outbound fetches; database sessions).

## 3.6 SEO and accessibility

| Item | Evidence | Status |
|---|---|---|
| Titles, descriptions, canonical, Open Graph, Twitter | `seo.spec.ts` (6 tests), integration `seo-parity.test.ts` | VERIFIED PASS |
| JSON-LD (`ProfessionalService`, `BreadcrumbList`, `Service`) | `JsonLd.tsx`, seo tests | VERIFIED PASS |
| Sitemap and robots per environment | route handlers + tests | VERIFIED PASS |
| Legacy `.html` redirects (301) | `next.config.ts` redirects, `routing.test.ts` | VERIFIED PASS |
| Lighthouse (lab) | tool not installed | NOT VERIFIED |
| Automated a11y (axe), colour contrast | tool not installed | NOT VERIFIED |
| Field metrics (CrUX / RUM) | none collected | NOT VERIFIED |

## Findings

| ID | Severity | Status | Summary |
|---|---|---|---|
| WT-1 | P2 | VERIFIED FAIL | No branded error boundary; database outages show the framework's generic error page |
| WT-2 | P3 | NOT VERIFIED | No automated accessibility or Lighthouse runs; add axe to the Playwright suite |
| WT-3 | P3 | VERIFIED | HSTS without `preload` (needs the final domain) |
