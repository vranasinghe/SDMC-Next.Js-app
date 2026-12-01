# 00 — Baseline audit (before the admin panel)

Date: 2026-12-02 · Branch: `feature/sdmc-essential-admin`, created from `origin/main` at `f4984a3`.
`sdmc-nextjs/` at `f4984a3` is identical to the local `migration/nextjs-m0` head `e221f35`; only
`.claude/launch.json` differs between those commits.

## 1. What exists

| Area | Finding |
|---|---|
| Framework | Next.js 16.4.6, React 19.3.1, TypeScript 6.0.3, Zod 4.6.7, Node ≥ 24 (24.16.0 here). Scripts run as plain `.ts` files through Node's type stripping. |
| Rendering | Every route is prerendered. `next.config.ts` sets `output: 'export'` (decision D-1 = B); `npm run build` (`scripts/build.ts`) runs the export, writes `out/_headers` and `out/_redirects`, and purges CSS in production. |
| Content source | `src/config/load.ts` reads `../sdmc/src/config/*.json` with `fs` at **build time**, validates it with Zod (`src/config/schemas/`) and cross-file rules (`src/config/rules.ts`), and caches it **once per process** (`let cache`). `src/config/index.ts → getContent()` caches the derived `Content` once per process too. |
| Repositories | `src/config/repositories.ts → buildContent(config, env, fixtures)` is a pure function that derives categories, services, related services, industries, articles and FAQs. It has typed query helpers (`getAllServices`, `getServiceBySlug` …) and is parity-tested against `sdmc/build/build.mjs` (`tests/integration/parity.test.ts`). |
| Page metadata | `src/config/pages.ts` reads front-matter from `../sdmc/src/pages/*.html` (`fs`) at build time. `allPages()` adds one page per service and article, and the sitemap is built from it. |
| Dynamic routes | `/services/[slug]` and `/articles/[slug]` use `generateStaticParams` and `dynamicParams = false`. With 0 articles, a placeholder slug is generated and then deleted from `out/` (finding B1). |
| SEO | `src/lib/seo/` builds page metadata, JSON-LD, robots and the sitemap. Staging (`SDMC_ENV` other than `production`) gets `noindex,nofollow`, robots `Disallow: /`, no sitemap, and `X-Robots-Tag`. |
| Security | `src/lib/security/headers.ts` has a **hash-based CSP**: the script hashes are computed from the export output per page, plus `'unsafe-hashes'` for the photograph focal-point style attributes. Headers reach the host only through `out/_headers`; `next dev` sends none. |
| Legacy redirects | `src/lib/routing/redirects.ts` has 20 `.html` → route 308 redirects, written to `out/_redirects`. |
| Consultation form | `src/modules/consultation`: markup and client-side validation only. **No submission path** (privacy rule M7). `rules.ts` rejects any configured endpoint. |
| Tests | Vitest has `unit` and `component` projects (18 files). Playwright e2e runs against the HTTPS static export (`tests/e2e/global-setup.ts`, port 3100), with projects `edge`, `firefox` and `webkit`. Python visual-parity tools are in `tests/visual/`. |
| Deployment | Cloudflare Pages static hosting was prepared (M10) and never deployed. Documents are in `docs/nextjs/`. |
| Legacy | `sdmc/` (static site and the JSON configuration) and `consenbuyerfile/` (template). Both are **read-only** for this work. |

## 2. Content that becomes owner-managed

From `sdmc/src/config` (validated today):

| File | Records | Professional-approval flag today |
|---|---|---|
| `services.json` | 6 categories, 11 services | each service `approval: "draft"`; categories `imageIsPlaceholder: true` |
| `service-details.json` | 11 detail records; 22 service FAQs (2 per service) | file-level `approval: "draft"` |
| `industries.json` | 6 industries | file-level `approval: "draft"`; every image `imageIsPlaceholder: true` |
| `consultants.json` | 1 consultant (no photo, no bio, no qualifications) | internal `note` (photo, bio and qualifications pending approval) |
| `faqs.json` | 7 general FAQs, some with `{{ contact.* }}` placeholders | file-level `approval: "draft"` |
| `articles.json` | 7 categories, **0 articles** | publication needs `approved: true` (rule) |

Everything else stays developer-controlled configuration: `site`, `brand`, `contact`, `navigation`,
`seo`, `home`, `about`, `forms`, `legal`, `photography`, and the page front-matter.

## 3. Dependency summary

See `03_CONTENT_DEPENDENCY_MATRIX.md` for the full matrix. All consumers get their data through
`getContent()` and the query helpers. No component reads JSON directly, so the database can be
introduced **under** the existing `Content` model, and the public components keep their markup.

## 4. Baseline test results (actual, before any change)

Environment: Windows 11 Home build 26300, Node 24.16.0, npm 11.13.0, Microsoft Edge (Playwright channel `msedge`).

| Command | Result |
|---|---|
| `npm run typecheck` | ✔ exit 0 |
| `npm run lint` | ✔ exit 0, 0 warnings |
| `npm run validate:content` | ✔ 6 categories, 11 services, 6 industries, 0 articles, 7 FAQs, 0 warnings |
| `npx vitest run` | ✔ 18 files, **215/215** tests passed |
| `npm run build` (staging export) | ✔ exit 0 |
| `npm run check:build` | ✔ 20 published pages + 404; CSP covers 106 inline scripts on 22 documents |
| `npx playwright test --project=edge` | ✔ **114/114** passed (45.6 s) |

Raw logs: `.generated/baseline/` (git-ignored).

### Known environmental limitations (recorded before the change)

- **Docker:** Docker 29.8.2 is installed, but the daemon was not running. Nothing that needs Docker could be executed here. `docker-compose.yml` is provided and was not run.
- **PostgreSQL:** PostgreSQL 18.2 binaries are installed, and a service listens on `127.0.0.1:5432` with credentials unknown to this work. The project therefore uses its **own** local cluster (`npm run db:local`, port 55432, data in the git-ignored `.data/`) and never touches the existing service.
- **Firefox:** the Playwright Firefox build fails on this Windows build (SxS mozglue error, M9 finding). Firefox e2e is BLOCKED here.
- **S3:** no S3-compatible service runs locally (MinIO would need Docker). Development and tests use the filesystem storage driver. The S3 driver is covered by unit tests with a fake client, and has not been run against a live bucket.

## 5. Architectural consequences

1. **The static export cannot host the CMS.** Draft and publish need request-time database reads, authentication, Server Actions and runtime headers. `output: 'export'` is removed and the app runs as a Node.js server (`next build && next start`, or `output: 'standalone'`).
2. **The process-level caches would serve stale content.** `getContent()` must become a per-request read of the published database content: React `cache()` per request, nothing kept per process. The static configuration may stay cached per process, because it is developer-controlled and changes only with a deployment.
3. **The hash-based CSP cannot cover runtime responses.** It moves to a per-request **nonce** CSP set in `src/proxy.ts`, keeping `'unsafe-hashes'` only for the known focal-point style values.
4. **`generateStaticParams` with `dynamicParams = false`** would hide newly published slugs. Both routes become dynamic and return `notFound()` for unknown, draft or archived slugs.
5. **The sitemap** must be generated per request from published records.
6. **The production CSS purge** (`optimise-css`) depends on build-time rendered pages, and new database content could need purged selectors. The runtime build therefore serves the unpurged original stylesheets (the staging behaviour). This is a known performance trade-off, recorded in `08_DEPLOYMENT_GUIDE.md`.
