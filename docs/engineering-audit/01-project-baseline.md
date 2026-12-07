# 01 — Project discovery and baseline

## Audit record

| Item | Value |
|---|---|
| Audit date | 7 December 2026 (UTC+05:30) |
| Repository | `vranasinghe/SDMC-Next.Js-app` (private) |
| Audited branch | `audit/engineering-fundamentals` = `main` (`fb95b47`) + PR #4 (8 commits, open) |
| Audited commit | `1e53879` |
| Uncommitted changes at start | `.claude/launch.json` (local dev port 3003); preserved, not committed |
| Environment | Windows 11 (MINGW64), Node.js 24.16.0, npm 11.13.0, Next.js 16.4.6, PostgreSQL (local cluster, port 55436) |
| Isolation | All tests, benchmarks and load tests used the local `sdmc_test` database. Production (Supabase) was touched only by read-only `SELECT`s and, separately and with the owner's approval, the PR #4 index migration |
| External testing | None against live systems beyond passive `GET` requests to the owner's own deployment |

> Earlier in the same engagement, an audit pass produced PR #4 (`docs/admin/14_ENGINEERING_AUDIT.md`).
> This independent audit re-examines the whole repository, including that work. Findings already
> remediated in PR #4 are reported with status **Fixed in PR #4 (unmerged)**; they are not on `main` yet.

## 0.1 Repository analysis

| Aspect | Finding (evidence) |
|---|---|
| Purpose | Website and CMS for S&D Management Consultants, a tax, accounting and advisory practice in Colombo (`README.md`, `PRODUCT.md`) |
| Target users | Prospective clients (public site); one Owner who edits content (admin panel) |
| Business problem | Replace a static site with one whose content the Owner can publish without a developer |
| Frontend | Next.js 16 App Router, React 19, TypeScript strict; legacy Bootstrap-based CSS kept for visual parity |
| Backend | Next.js server: Server Components, Server Actions (26 admin actions), 3 route handlers |
| Database | PostgreSQL 16+ via Prisma 7 + `@prisma/adapter-pg`; hosted on Supabase |
| External services | Supabase Postgres, Supabase Storage (S3 API); no third-party APIs at runtime |
| Authentication | Better Auth (e-mail + password, scrypt), database sessions, `src/server/auth/*` |
| Authorization | Single role (Owner). `requireAdmin()` in every action and admin page; proxy cookie check |
| Deployment | Vercel (live, `hnd1`), Render Blueprint (`render.yaml`, currently failing), Docker (`Dockerfile`, not built locally) |
| Background processing | None (not required) |
| Testing | Vitest (unit, component, db, integration parity), Playwright (Edge, Firefox, WebKit, journeys), Python visual/SEO parity scripts |
| CI/CD | `.github/workflows/ci.yml`: verify (staging + production) and e2e in 3 browsers; platform auto-deploy from `main` |
| Configuration | `.env.example` (documented), `src/lib/env.ts` (validated), `src/server/db/pool.ts` (PR #4) |
| Documentation | 15 guides in `docs/admin/` (architecture, DB, security, tests, deployment, user guide, hosting) |

### Modules

| Module | Responsibility |
|---|---|
| `src/app` | Routes: 13 public pages, 27 admin pages, `/preview`, 3 route handlers |
| `src/modules/*` | Public feature UI (home, services, industries, knowledge-centre, consultation, …) |
| `src/components/*` | Shared UI: layout, navigation, SEO, admin shell and editors |
| `src/config/*` | Zod content schemas, static config loader, content rules |
| `src/server/content/*` | Draft validation and persistence per content type |
| `src/server/publishing/*` | Publish, unpublish, archive, restore engine, published snapshot loader |
| `src/server/auth/*` | Better Auth setup, sessions, rate limiting, owner management |
| `src/server/media`, `storage` | Image processing (sharp) and storage drivers (fs / S3) |
| `src/server/db` | Prisma client and pool settings |
| `src/proxy.ts` | Per-request nonce CSP, admin cache and robots headers, optimistic sign-in redirect |

## 0.2 Classification

**Corporate website with an integrated single-editor CMS.** It is a full-stack web application, not
multi-tenant and not commerce. Practice applicability:

| Practice | Applicability |
|---|---|
| Server-side auth and authorisation, input validation, CSP, safe uploads | Mandatory |
| Relational integrity, transactions, migrations, backups | Mandatory |
| SEO, accessibility, responsive design | Mandatory (public brochure site) |
| Automated tests incl. e2e, CI gates | Mandatory |
| Observability (errors, uptime) | Recommended |
| Caching layer, CDN tuning | Optional at current traffic |
| Microservices, queues, Redis, multi-region, RBAC beyond one role | Unnecessary |

## 0.3 Verified baseline (commands executed)

| Command | Exit | Result |
|---|---|---|
| `npm run typecheck` | 0 | pass |
| `npm run lint` | 0 | pass (zero warnings policy) |
| `npm run validate:content` / `validate:assets` | 0 / 0 | pass |
| `npm test` (unit + component + integration) | 0 | 281 passed (273 on `main`) |
| `npm run test:db` | 0 | 35 passed (34 on `main`) |
| `npm run build` | 0 | standalone build produced |
| `npx playwright test --project=edge --project=journeys` | 0 | 157 passed in 1.1 min |
| `npx playwright test tests/e2e/admin-content.spec.ts --project=edge --repeat-each=5` | 0 | 60 passed (`main`: 56 passed, 4 failed) |
| `npx playwright test … --project=firefox` | 1 | **Blocked:** `browserType.launch: spawn UNKNOWN` (local machine) |
| `npm audit --omit=dev` | 0 | 0 vulnerabilities (`main`: 3 high) |
| `npx prisma migrate status` (test DB, Supabase) | 0 | up to date |
| `npx prisma migrate diff --from-config-datasource --to-schema` (test DB) | 0 | empty migration (no drift) |
| `npm run dev` + smoke (`/`, `/services`, unknown, `/admin/login`) | — | 200, 200, 404, 200 |
| GitHub Actions on PR #4 | — | verify ×2, e2e Edge, Firefox, WebKit: all pass |

A successful build is not treated as proof of behaviour. Behaviour evidence comes from the test
suites and the independent checks in 07 and 09.
