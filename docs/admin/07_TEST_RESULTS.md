# 07 — Test results

These are actual results from the development machine on **2026-12-03**, branch
`feature/sdmc-essential-admin`. Nothing here is estimated: every number is copied from the run
output. The environment:
- Windows 11;
- Node.js 24;
- PostgreSQL 18 on 127.0.0.1:55432 (`npm run db:local`), with the `sdmc_test` database for tests;
- Microsoft Edge (Playwright channel `msedge`).

## 1. Summary

| Check | Command | Result |
|---|---|---|
| Type check | `npm run typecheck` | ✅ no errors |
| Lint (0 warnings allowed) | `npm run lint` | ✅ no problems |
| Unit tests | `npx vitest run --project unit` | ✅ 238 / 238 (17 files) |
| Component tests | `npx vitest run --project component` | ✅ 28 / 28 (5 files) |
| Database integration tests | `npm run test:db` | ✅ 33 / 33 (6 files) |
| Production build | `npm run build` | ✅ |

**Defect found by the new unit tests and fixed in M8:** an impossible date such as `2026-02-30`
was accepted as an article's published or reviewed date, because `Date.parse` rolls it over to
2 March. The rule now round-trips the date (`src/server/content/schemas.ts`).
| End-to-end, Edge suite + journeys 1–20 | `npm run test:e2e` | ✅ 157 / 157 (136 Edge + 21 journeys) — **three consecutive runs**, no retries |
| Firefox / WebKit projects | `npm run test:e2e:all` | ⚠️ Firefox cannot launch on this machine (blocked by local policy); WebKit runs. Not a product failure; CI runs both on Linux |

## 2. Unit tests (`tests/unit`)

| Area (brief §26) | Where |
|---|---|
| Service, industry, consultant, article and FAQ validation (draft and publication rules) | `content-schemas.test.ts` |
| Safe slug handling (format, reserved route names, generation from titles) | `content-schemas.test.ts` |
| Publication rules (complete snapshots, related records required, https references, unsafe article links refused, FAQ placeholders, calendar-valid dates) | `content-schemas.test.ts`, `admin-editor.test.ts` |
| Media validation (formats, limits, metadata stripping, storage keys, S3 driver with a fake client) | `media.test.ts` |
| Authorisation helpers (safe post-sign-in redirects, password policy, client address) | `admin-auth.test.ts` |
| Security headers and CSP, environment parsing, SEO files, page metadata | `security-headers.test.ts`, `env.test.ts`, `crawl-files.test.ts`, `page-metadata.test.ts` |

## 3. Database integration tests (`tests/db`, real PostgreSQL)

| Area (brief §26) | Test file |
|---|---|
| Database migration; import of the existing content; idempotent seed; database-built content equals the static site's | `import.test.ts` |
| Content creation and editing; draft isolation; publication transactions; related-record validation; revision restoration; activity entries | `publishing.test.ts` |
| Media references, usage, public visibility, deletion rules, upload rollback | `media.test.ts` |
| Owner provisioning, no public sign-up, password reset revokes sessions, rate limiting | `auth.test.ts` |
| My Account: name change, session list and sign-out of others, password change (wrong current password refused, other sessions ended) | `account.test.ts` |
| Draft preview (draft swapped in, nothing written, incomplete drafts report errors); Activity Log filters (Sri Lanka calendar days, unknown values ignored) | `preview-activity.test.ts` |

## 4. End-to-end: acceptance journeys 1–20 (`tests/e2e/journeys.spec.ts`)

The journeys run in order in one signed-in Edge browser, against the **production server build**
on HTTPS with a freshly seeded test database. They publish real content, so they run as their own
Playwright project after the main suite. Every value is synthetic.

| # | Journey | Result | How it is verified |
|---|---|---|---|
| 1 | Administrator logs in | ✅ | Sign-in form → Dashboard |
| 2 | Unauthorised visitor cannot access admin content | ✅ | `/admin`, `/admin/services`, `/admin/activity`, `/admin/account`, `/preview/…` redirect to sign-in; a private image is 404 |
| 3 | Dashboard shows actual database counts | ✅ | Live/Draft cells compared with `COUNT(*)` from the database for four modules |
| 4 | Adds a service as a draft | ✅ | Database row has status `DRAFT` |
| 5 | Draft service unavailable publicly | ✅ | `/services/<slug>` 404; not on `/services` |
| 6 | Publishing creates an accessible public service route without rebuilding | ✅ | Same server process; page 200 with the new content; listed on `/services` |
| 7 | Editing an industry updates the Industries page after publication | ✅ | Text absent after Save draft, present after Publish |
| 8 | Adding a consultant updates the consultant section | ✅ | `/about` before/after |
| 9 | Creating and publishing an article updates the Knowledge Centre | ✅ | Article page 404 → 200; listed on `/knowledge-centre` |
| 10 | Published article found through public search | ✅ | Visitor types a unique keyword; exactly that card remains |
| 11 | Updating an FAQ changes the public FAQ section | ✅ | Homepage before/after |
| 12 | Uploading and selecting a photograph updates the published component | ✅ | Upload → choose in the service editor → publish → the public page references `/media/…`, which serves `image/png` to a visitor |
| 13 | Saving a draft does not replace published content | ✅ | Public page keeps the published text after Save draft |
| 14 | Restoring a previous revision updates the website | ✅ | Revision 3 published, revision 1 restored as revision 4; public page shows revision 1's text and no image |
| 15 | Activity Log records actual changes | ✅ | Filtered log lists the publications, the restore and the upload by name |
| 16 | Unauthorised mutation requests are rejected | ✅ | Captured Server Action replayed without a session and with a foreign `Origin` → no database change; same request from the right origin → applied (control) |
| 17 | Malicious or unsupported uploads are rejected | ✅ | Script renamed `.png`, SVG with `onload`, GIF, 11 MB file → clear messages, no new record |
| 18 | Application restart does not remove saved content | ✅ | A second, freshly started server process on the same database serves the new service, consultant and article |
| 19 | Unpublishing an article removes public access and sitemap inclusion | ✅ | Article page 404, removed from the Knowledge Centre; the production sitemap generated from the database drops it (see note) |
| 20 | Public navigation, SEO and consultation privacy intact | ✅ | Every header link 200; canonical + description present; staging `noindex`; consultation form sends no request |
| — | No console errors or failed requests in the admin browser during the journeys | ✅ | Collected throughout |

**Note on J19.** A build serves one environment, and the test build is a staging build, which
serves no sitemap (404, also asserted). The test therefore generates the production sitemap from
the same database with the same functions that serve `/sitemap.xml` in production. A request to a
production build was not made.

## 5. End-to-end: main Edge suite (other specs)

Besides the journeys, the suite covers:
- **The public site:** pages, assets, home, interactions, SEO, security headers, the shell at
  several widths, and the smoke test.
- **The admin:**
  - sign-in, lock-out and sign-out (`admin.spec.ts`);
  - the module editors, categories, FAQ placement, Media Library, preview and revision history,
    the Activity Log filters and My Account (`admin-content.spec.ts`).

It also checks the responsive admin layout:
- the phone drawer and the desktop rail (`admin.spec.ts`);
- every module page at **375, 768 and 1440 px** with no horizontal overflow
  (`admin-content.spec.ts`).

CSP violations in the console are collected on the admin pages and must be zero.

## 6. Earlier milestone runs (recorded at the time)

| Milestone | Commit | E2E (Edge) | Vitest |
|---|---|---|---|
| M5 Knowledge Centre and FAQs | `da833fb` | 131 / 131 × 3 runs | — |
| M6 Media Library | `a00eda6` | 132 / 132 × 3 runs | 276 / 276 |
| M7 Preview, revisions, Activity Log | `6510e8b` | 134 / 134 × 3 runs | 280 / 280 |
| M8 Account, journeys, docs | (this commit) | 157 / 157 (136 Edge + 21 journeys) × 3 runs | 299 / 299 |

## 7. Not tested here

| Item | Why | What to do |
|---|---|---|
| S3 storage against a real bucket | No bucket or credentials on this machine; the driver is tested with a fake client | Upload, view and delete one image on staging (08 §6) |
| Docker image build | Docker daemon not available | Build and smoke-test on the target platform (08 §4) |
| A `SDMC_ENV=production` server build | The suite uses one staging build; production differences (sitemap, no `noindex`) are covered by `seo.spec.ts` when run with `SDMC_ENV=production` and by J19's generated sitemap | Run `SDMC_ENV=production npm run build && SDMC_ENV=production npx playwright test seo security` before go-live |
| Firefox | Blocked on this machine | CI (`.github/workflows/sdmc-nextjs.yml`) runs Firefox and WebKit on Linux |
| Lighthouse and visual regression against the static site | Out of scope for the CMS milestone; covered in the earlier migration reports (`docs/nextjs/`) | — |
