# 14 — Engineering fundamentals audit

Audit date: 7 December 2026 · Branch: `audit/engineering-fundamentals` · Scope: the whole repository
(application, database, tests, CI, deployment configuration and documentation).

**Method.** A baseline was established before any change: every static check and test suite was
run. Each finding below was verified in code, and for defects, reproduced with a test or a
measurement. Nothing in this report is estimated: where something could not be verified on the
development machine, it says so.

---

## 1. Summary

The application was already well engineered. It has strict TypeScript, ESLint module boundaries,
Zod validation on every input, server-side authorisation on every admin action, a nonce-based CSP,
transactional publishing with optimistic locking, and an extensive test pyramid. The audit found
**one data-integrity bug**, **two missing database indexes**, **one unsafe configuration parse**,
**one hanging-request risk**, **two test-reliability defects** and **three high-severity dependency
advisories**. All of them are fixed on this branch, each with a test or a benchmark.

| Gate | Baseline (before) | After |
|---|---|---|
| `npm run typecheck` | pass | pass |
| `npm run lint` (zero warnings) | pass | pass |
| `validate:content`, `validate:assets` | pass | pass |
| Unit and component tests (Vitest) | 273 passed | **281 passed** (+8) |
| Database tests (real PostgreSQL) | 34 passed | **35 passed** (+1) |
| Production build | pass | pass |
| End-to-end, Edge + admin journeys (Playwright) | not run before the change | **157 passed** |
| Admin content e2e, Edge, 5 repeats | 56 passed, 4 failed | **60 passed** |
| `npm audit --omit=dev` | **3 high** | **0** |

Firefox and WebKit cannot be launched on the development machine (`browserType.launch: spawn
UNKNOWN`, as recorded in report 10). They run in CI on every push.

## 2. Architecture

### Current architecture (verified)

```mermaid
flowchart LR
    V([Visitor]) --> PX
    O([Owner]) --> PX
    subgraph APP["Next.js 16 application (one deployable)"]
        PX["proxy.ts<br/>per-request nonce CSP"]
        subgraph PRES["Presentation"]
            PUB["Public routes<br/>src/app + src/modules"]
            ADM["Admin routes<br/>src/app/admin"]
            ACT["Server Actions<br/>requireAdmin() on all 26"]
        end
        subgraph BIZ["Business logic (src/server)"]
            CONTENT["content/*<br/>Zod validation, drafts"]
            PUBL["publishing/*<br/>engine, snapshots"]
            AUTH["auth/*<br/>Better Auth, rate limit"]
            MEDIA["media + storage<br/>sharp, S3 / fs driver"]
        end
        DATA["db/client.ts + pool.ts<br/>Prisma 7 + node-postgres"]
        PX --> PUB & ADM
        ADM --> ACT --> CONTENT & PUBL & AUTH & MEDIA
        PUB --> PUBL
        CONTENT & PUBL & AUTH & MEDIA --> DATA
    end
    DATA -->|verified TLS| PG[("PostgreSQL<br/>Supabase")]
    MEDIA -->|S3 API| S3[("Supabase Storage")]
```

Layering is real and enforced. Routes and components hold presentation only. `src/server` holds
business rules and data access. ESLint keeps `config/` and `lib/` UI-free, and stops shared
components from importing feature modules.

### Proposed architecture

**No structural change is proposed.** A single Next.js deployable over one PostgreSQL database
and one bucket fits the load: one editor and a brochure site. Microservices, Redis, queues or a
second database would add operational cost without solving an observed problem. The changes on
this branch harden the existing layers:

```mermaid
flowchart LR
    ACT["Server Actions"] --> MEDIA["uploadMedia()<br/>+ race-safe on unique sha256"]
    PUB["Public pages"] --> LOADER["loadPublishedContent()<br/>+ FAQs grouped in O(n)"]
    IMG["/media route"] --> ISPUB["isPublicMedia()<br/>+ GIN index lookup"]
    MEDIA & LOADER & ISPUB --> POOL["pool.ts<br/>+ validated size, 10 s connect timeout"]
    POOL --> PG[("PostgreSQL<br/>+ media_asset_sha256_key<br/>+ content_revision_mediaIds_idx")]
```

## 3. Findings and remediation

Priority: **P1** fix before go-live · **P2** fix soon · **P3** improvement.

| ID | Priority | Area | Finding (verified) | Status |
|---|---|---|---|---|
| B-1 | P1 | Data integrity | `uploadMedia()` checked for an identical image, then inserted. Concurrent identical uploads all passed the check. **Reproduced:** 8 simultaneous uploads stored 8 records in 9 of 10 runs | **Fixed:** unique `sha256` and a race-safe fallback; regression test added |
| S-7 | P1 | Dependencies | `npm audit --omit=dev`: 3 high (GHSA-7589-6fvf-x4pw, ReDoS in `effect` ≤ 3.22.0, pinned by `@prisma/config` 7.10.1). This is the open item S-5 from report 06, now rated high. It fails the CI audit step | **Fixed:** `overrides.effect = 3.22.6`; Prisma validate, generate and migrate status re-verified |
| D-1 | P2 | Database | `content_revision."mediaIds"` had no index. `isPublicMedia()` runs `mediaIds @> ARRAY[id]` (confirmed from Prisma's generated SQL) on every public image request: a sequential scan | **Fixed:** GIN index; up to 300× faster (§5) |
| D-2 | P2 | Database | `media_asset.sha256` had no index, so the duplicate check on every upload was a sequential scan | **Fixed** by the B-1 unique index; up to 99× faster |
| C-1 | P2 | Configuration | `Number(process.env.DATABASE_POOL_MAX ?? 10)`: `""` becomes 0 and `"abc"` becomes NaN. The failure surfaced only on the first request | **Fixed:** `pool.ts` validates 1–100 and fails at startup; 8 unit tests |
| C-2 | P2 | Resilience | No connection timeout. node-postgres waits forever, so when Supabase's pooler refused clients (`EMAXCONNSESSION`, seen on Vercel and Render), requests hung until the platform killed them | **Fixed:** `connectionTimeoutMillis: 10 s`, explicit `idleTimeoutMillis: 10 s` |
| T-1 | P2 | Tests | E2E "industry … archive" was intermittent in Firefox CI (`NS_BINDING_ABORTED`). Root cause: the test navigated while the editor's `router.refresh()` transition was still running | **Fixed:** the test waits for `form[aria-busy]` to clear |
| T-2 | P2 | Tests | E2E "consultant draft" used a fixed name, so any repeat or **CI retry** failed on a duplicate slug. Reproduced: 4 of 5 failed with `--repeat-each=5` | **Fixed:** unique name; 60 of 60 pass |
| A-1 | P3 | Algorithm | The public loader filtered all FAQs once per service, twice: O(services × FAQs) per page view | **Fixed:** grouped in a `Map` once, O(services + FAQs); output unchanged (parity tests pass) |
| OPS-1 | P2 | Operations | Render guide recommended Supabase's session pooler (5432), which is limited to 15 clients shared project-wide. That caused the Render `EMAXCONNSESSION` outage | **Fixed** in PR #3 (port 6543) |

### Verified as sound (no change needed)

| Fundamental | Evidence |
|---|---|
| Separation of concerns | Presentation in `src/app` and `src/components`, business rules in `src/server/content` and `src/server/publishing`, data access through `db()`. Enforced by ESLint rules |
| Input validation | Every admin input goes through Zod schemas (`src/server/content/schemas.ts`); field errors are returned, never thrown to the client |
| Server-side authorisation | All 26 exported admin Server Actions call `requireAdmin()` (checked by script). `/preview` and private `/media` call `getAdmin()` |
| CSRF | Server Actions only (no custom POST API); Next.js checks the `Origin` against the host for Server Actions; session cookie `SameSite=Lax` |
| XSS | Two `dangerouslySetInnerHTML` uses only: a constant script, and JSON-LD with `<` escaped to `<`; ESLint allow-list |
| Injection | No `$queryRawUnsafe`/`$executeRawUnsafe`; one parameterless tagged `$queryRaw` (`SELECT 1`) |
| Secrets | No credentials in tracked files (git grep for keys and connection strings with passwords); `.env` ignored |
| Uploads | Re-encoded with sharp, type from bytes not filename, size limits, private by default, `nosniff`, unguessable ids |
| Rate limiting | Per account and per client address (`login_attempt`, indexed `(key, createdAt)`), retention purge |
| Pagination | Activity log and media library paginate server-side (`skip`/`take`); other lists are bounded by the domain (11 services) |
| N+1 queries | Public pages run a constant 8 queries (7 in parallel + 1 batched media `IN`), shared per request with React `cache()` |
| Transactions and concurrency | Publishing, restore, upload and reorder run in `$transaction`; optimistic locking by `version` |
| Migrations | Forward-only Prisma migrations; drift check against the migrated test database: *empty migration* |

## 4. Database

### Entity relationship diagram

```mermaid
erDiagram
    AdminUser ||--o{ AdminSession : has
    AdminUser ||--o{ AdminAccount : has
    AdminUser |o--o{ MediaAsset : uploaded
    AdminUser |o--o{ ContentRevision : created
    AdminUser |o--o{ ActivityLog : performed
    ServiceCategory ||--o{ Service : groups
    MediaAsset |o--o{ ServiceCategory : image
    MediaAsset |o--o{ Service : image
    MediaAsset |o--o{ Industry : image
    MediaAsset |o--o{ Consultant : portrait
    MediaAsset |o--o{ Article : "featured image"
    Service ||--o{ ServiceRelation : "related from"
    Service ||--o{ ServiceRelation : "related to"
    Industry ||--o{ IndustryService : serves
    Service ||--o{ IndustryService : "served by"
    Service |o--o{ Faq : answers
    ArticleCategory ||--o{ Article : groups
    ContentRevision |o--o| Service : "published as"
    ContentRevision |o--o| Industry : "published as"
    ContentRevision |o--o| Consultant : "published as"
    ContentRevision |o--o| Article : "published as"
    ContentRevision |o--o| Faq : "published as"

    MediaAsset {
        string id PK
        string storageKey UK
        string sha256 UK
    }
    ContentRevision {
        string id PK
        string entityType
        string entityId
        int revisionNumber
        json snapshot
        string_array mediaIds "GIN index"
    }
    Service {
        string id PK
        string slug UK
        string categoryId FK
        string status
        int version
        string publishedRevisionId UK
    }
```

Keys and constraints: every table has a `cuid` primary key. Natural identifiers (`slug`, `email`,
`storageKey`, `sha256`, `(entityType, entityId, revisionNumber)`) are unique. Foreign keys use
`Restrict` where deletion would lose meaning (media in use, categories with services) and
`Cascade` or `SetNull` elsewhere. Full detail is in [02 Database design](02_DATABASE_DESIGN.md).

### Connection management

Supabase is used through its **transaction pooler (6543)** at runtime and the session/direct
connection for migrations (`DIRECT_URL`). The pool is per process, validated (`pool.ts`), times out
connections after 10 s and releases idle ones after 10 s. Serverless hosts should use
`DATABASE_POOL_MAX=3`.

### Backup, restoration and recovery

The procedure is in [08 §7](08_DEPLOYMENT_GUIDE.md): `pg_dump --format=custom` before every release,
daily provider backups, bucket versioning, a quarterly restore test into staging. For the hosted
setup:

| Layer | Recovery source | Action |
|---|---|---|
| Database | Supabase daily backups (point-in-time recovery on paid plans) + manual dump before each release | Restore into an **empty** database with `pg_restore --no-owner` |
| Media | Supabase Storage bucket `sdmc-media` | Enable versioning or copy the bucket with each dump |
| Application | Git history; previous Vercel/Render deployment | Instant rollback in the platform; migrations are forward-only, so restore the dump if a migration changed data |

**Not verified:** a restore test against the hosted Supabase project has not been run (it requires
a second project). Run it before go-live.

## 5. Benchmarks (actual measurements)

### Database indexes

`node --env-file=.env scripts/bench-media-indexes.ts` on the local PostgreSQL test database: synthetic
rows inside a rolled-back transaction, median of 7 `EXPLAIN ANALYZE` runs, the same query text
Prisma generates.

| Data size | Query | Before | Plan before | After | Plan after | Speed-up |
|---|---|---|---|---|---|---|
| 50,000 revisions / 20,000 assets | `isPublicMedia` (`mediaIds @>`) | 5.415 ms | Seq Scan | 0.018 ms | Bitmap Index Scan (GIN) | **300.8×** |
| | upload duplicate check (`sha256 =`) | 0.596 ms | Seq Scan | 0.006 ms | Index Scan (unique) | **99.3×** |
| 500 revisions / 200 assets | `isPublicMedia` | 0.295 ms | Seq Scan | 0.017 ms | Bitmap Index Scan | 17.4× |
| | upload duplicate check | 0.116 ms | Seq Scan | 0.005 ms | Index Scan | 23.2× |

Production today has 47 revisions and 0 media assets (read-only count, 7 Dec 2026). The benefit grows
with every publication.

### FAQ grouping (A-1)

Node.js micro-benchmark, median of 9 × 1,000 iterations, results checked equal:

| Size | Before (filter per service) | After (Map) | Speed-up |
|---|---|---|---|
| 11 services × 40 FAQs (≈ today: 11 published, 29 FAQs) | 4.31 µs | 1.34 µs | 3.2× |
| 50 × 500 | 239.69 µs | 7.55 µs | 31.7× |
| 200 × 2,000 | 2,719.28 µs | 25.26 µs | 107.7× |

At today's size the saving is about 3 µs per page view, which is negligible. The change removes
quadratic growth; it is not a user-visible speed-up.

## 6. Security findings

| ID | Finding | Severity | Status |
|---|---|---|---|
| S-1 | Password-only sign-in | Medium | Open: two-factor recommended before go-live (report 06) |
| S-2 | S3 driver tested with a fake client only | Low | Partly verified: the live Vercel deployment uses Supabase Storage; upload/view/delete on it not yet exercised end to end |
| S-3 | Rate limits depend on the real-IP header | Low | Mitigated: `SDMC_CLIENT_IP_HEADER=x-real-ip` documented for Vercel; Render header still to confirm |
| S-4 | HSTS without `preload` | Low | Open (needs the final domain) |
| S-5 / S-7 | `effect` ReDoS through the Prisma CLI | High (advisory) | **Fixed** (override to 3.22.6) |
| S-6 | No independent penetration test | — | Open |
| B-1 | Duplicate-upload race | Medium (integrity) | **Fixed** |

## 7. Files changed on this branch

| File | Change |
|---|---|
| `prisma/schema.prisma` | `MediaAsset.sha256 @unique`; `@@index([mediaIds], type: Gin)` on `ContentRevision` |
| `prisma/migrations/20261207090000_media_lookup_indexes/migration.sql` | New migration (two indexes) |
| `src/server/content/media.ts` | Race-safe upload (P2002 → existing record); `findUnique` by hash |
| `src/server/db/pool.ts` | New: validated pool size, connect and idle timeouts |
| `src/server/db/client.ts` | Uses `poolOptions()` |
| `src/server/publishing/public-content.ts` | FAQs grouped once by service |
| `tests/db/media.test.ts` | Regression test: 8 concurrent identical uploads → 1 record, 1 file, 1 log entry |
| `tests/unit/db-pool.test.ts` | New: 8 tests for pool options |
| `tests/e2e/admin-content.spec.ts` | T-1 wait for the refresh; T-2 unique consultant name |
| `scripts/bench-media-indexes.ts` | New: reproducible index benchmark (test database only, rolled back) |
| `package.json`, `package-lock.json` | `overrides.effect = 3.22.6` |
| `docs/admin/14_ENGINEERING_AUDIT.md` | This report |
| `docs/admin/06_SECURITY_REPORT.md` | S-5 marked resolved |

**Deploying:** run `npm run db:migrate` against Supabase before (or right after) deploying this
branch. Both statements are additive; the unique index was checked against production (no duplicate
hashes).

## 8. Remaining limitations and technical debt

- **Firefox/WebKit locally:** cannot launch on the development machine; covered only by CI.
- **Code coverage:** not measured; there is no coverage threshold in CI.
- **Health check:** platforms probe `/robots.txt` (no database). A `/health` endpoint that also
  checks the database would surface pooler exhaustion earlier. Not added (no monitoring yet consumes it).
- **Monitoring and alerting:** logs go to the platform's stdout only; no error tracking or uptime
  alerts are configured.
- **Request caching:** every public page reads the published snapshot from the database (8 queries).
  That is correct for instant publishing and cheap at this scale. If traffic grows, add tag-based
  caching invalidated on publish.
- **Restore test** against the hosted database not yet run (§4).
- **Open security items** S-1, S-4, S-6 (§6).
- `services.ts` category reassignment updates services one by one inside a transaction. That is
  bounded by the 11 services and acceptable.

## 9. Production readiness

| Area | State | Evidence |
|---|---|---|
| Environment separation | Ready | `SDMC_ENV` fixed at build; server refuses a mismatched environment; staging is `noindex` |
| Configuration | Ready | Validated env (`env.ts`, `pool.ts`); secrets only in platform settings |
| Deployment | Ready | Vercel live (200/404 verified 7 Dec); Render Blueprint; Docker image (not built locally) |
| Database | Ready after this migration | Migrations, TLS, RLS lock-down, transaction pooler, indexes |
| Health checks | Partial | Platform probe on `/robots.txt` only |
| Logging and monitoring | Partial | stdout logs; no alerting |
| Backups and rollback | Documented, not rehearsed | 08 §7; restore test pending |
| Security | Good, with open items | §6 |
| Tests and CI | Strong | 281 + 35 + 157 tests here, plus 3 browsers in CI, audit gate |

**Assessment:** ready for a staging launch now. Before the production go-live, complete:
the restore rehearsal, two-factor sign-in (S-1), uptime and error alerting, and the custom domain
with HSTS preload.

## 10. Engineering scores

| Category | Score | Evidence |
|---|---|---|
| Program logic and structure | **9/10** | Enforced layering, Zod at every boundary, typed results instead of thrown errors, optimistic locking. −1: the upload race (now fixed) shows that concurrency was not tested everywhere |
| Data structures and algorithms | **8/10** | Maps and sets for lookups in the loader; constant query count; server-side pagination. A-1 was quadratic (now linear) |
| Web technologies and security | **8/10** | Nonce CSP, server-side authorisation on all actions, safe uploads, rate limiting, 0 advisories after the fix. Open: 2FA, penetration test, HSTS preload |
| Database engineering | **8/10** | Sound keys, constraints and transactions; forward-only migrations with no drift; TLS and RLS. Two missing indexes and a missing uniqueness constraint (now fixed); restore not rehearsed |
| Git and version control | **8/10** | Conventional commits, feature branches, PRs with CI gates. Branch protection is not enabled on `main` |
| Testing and debugging | **9/10** | Unit, component, database, e2e in 3 browsers, journeys, SEO and visual parity; each bug here got a reproduction and a regression test. No coverage measurement |
| Production readiness | **7/10** | Deployed and documented, with environment guard rails. Missing alerting, a database health check and a rehearsed restore |
