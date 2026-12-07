# 11 — Production readiness (DevOps, scalability, observability, documentation)

## 7.6 DevOps and deployment: **7.0 / 10**

| Item | State | Status |
|---|---|---|
| Build | `npm run build` → `.next/standalone`; one build per environment (`SDMC_ENV` fixed at build, checked at start by `instrumentation.ts`) | VERIFIED PASS |
| Environments | Local dev, isolated test DB, staging behaviour (`noindex`), production mode | VERIFIED |
| Vercel | Live, 200/404 correct (7 Dec) | VERIFIED |
| Render | Blueprint present; service returns **502** (deploy not healthy; logs needed) | VERIFIED FAIL (ops) |
| Docker | `Dockerfile` present; never built on the development machine | NOT VERIFIED |
| CI/CD | Full CI; auto-deploy on push; not gated by branch protection | PARTIALLY |
| Health checks | Platforms probe `/robots.txt` (no DB); no readiness endpoint covering the database | PARTIALLY |
| Secrets | Platform environment settings; `.env` ignored; standalone build strips `.env` | VERIFIED |
| Rollback | Platform instant rollback; forward-only migrations plus a pre-release dump | CODE REVIEW ONLY |
| Reproducibility | Lockfile, `.nvmrc` (24), `npm ci`; infrastructure as code for Render (`render.yaml`) and Vercel (`vercel.json`) | VERIFIED |

## 7.7 Scalability and reliability: **7.0 / 10**

| Item | Assessment |
|---|---|
| Statelessness | All state in PostgreSQL and storage; journey J18 starts a second server and reads the same content (verified) |
| Horizontal scaling | Feasible (stateless); limited by database connections. Use the transaction pooler and a small pool per instance |
| Timeouts | DB connect timeout 10 s (PR #4); platform function timeouts |
| Retries, backoff, circuit breakers | None. Acceptable: there are no external calls besides the DB and storage, so a failure surfaces as an error page |
| Graceful degradation | Invalid snapshots are skipped rather than rendered; no branded error page (WT-1) |
| Single points of failure | One Supabase project (DB + storage), one region |
| Tested scalability | 10-concurrent local load only (§10). Higher loads NOT VERIFIED |

## 7.8 Observability: **3.5 / 10**

| Signal | State |
|---|---|
| Application logs | stdout; 2 explicit `console.error` sites; not structured |
| Error tracking | none |
| Metrics, tracing | none (platform dashboards only) |
| Uptime and alerting | none. The Render outage and the Vercel pool exhaustion were discovered manually |
| Audit log | Strong: `activity_log` records every admin action, sign-in and failure, with actor and time |

## 7.9 Documentation: **9.0 / 10**

15 guides (architecture, database, content matrix, admin UI, publishing, security, test results,
deployment, user guide, completion report, Supabase, Render, Vercel, audit), plus README and
`.env.example`. Accurate in nearly all checks. Exceptions: `08_DEPLOYMENT_GUIDE.md:20,169` refers
to `deploy-staging.yml` and `sdmc-nextjs.yml` (neither exists; CI is `ci.yml`) and asks to add the
journeys project (already done). No ADR folder, although decisions are recorded inside the guides.

## Verdict

| Environment | Ready? | Conditions |
|---|---|---|
| Staging / soft launch | **Yes** | Merge PR #4 (index migration already applied) |
| Production go-live | **Conditionally** | Rehearse a restore; add uptime and error alerting; protect `main`; branded error page; decide 2FA; final domain + HSTS preload; fix or retire the Render service |
