# 05 — Database engineering

**Score: 8.0 / 10** · Evidence: schema review, migrations, execution plans, db tests, read-only production checks.

## 4.1 Technology selection

PostgreSQL is the right choice. The content is relational (services ↔ categories ↔ industries ↔
FAQs ↔ media). Publishing needs transactions and constraints. JSONB stores immutable revision
snapshots. Arrays with GIN support "which revisions use this image". A document, key-value or
vector store would add nothing. Supabase provides managed backups, TLS and pooling.

## 4.2 Schema (see `diagrams/er-diagram.md`)

| Aspect | Assessment | Evidence |
|---|---|---|
| Primary keys | `cuid` on every table | `schema.prisma` |
| Unique constraints | `slug`, `email`, `token`, `storageKey`, `sha256` (PR #4), `publishedRevisionId`, `(entityType, entityId, revisionNumber)`, `ArticleCategory.title` | `schema.prisma` |
| Foreign keys | Explicit `onDelete`: `Restrict` for media in use, categories with services, FAQ→service; `Cascade` for join rows and sessions; `SetNull` for actors | `schema.prisma:89-461` |
| Not-null and defaults | Required columns `NOT NULL`; sensible defaults (`altText ''`, timestamps `now()` as `timestamptz(3)`) | `migration.sql` |
| Check constraints | None: value rules live in Zod (e.g. lengths, enums via Postgres enum types) | Acceptable; enums enforced by Postgres |
| Normalisation | 3NF for live content; revisions intentionally denormalised (immutable snapshots) | design doc 02 |
| Naming | snake_case tables via `@@map`, camelCase columns (Prisma default) | consistent |
| Lifecycle | `status` enum + `version` + `publishedRevisionId`; activity log is append-only | engine + adapters |
| Server-only access | RLS enabled and no policies for `anon`/`authenticated`, so Supabase's public API cannot read the tables | migration `20261206122000_server_only_access`, `schema-security.test.ts` |

## 4.3 Queries

| Query pattern | Index | Plan (verified) |
|---|---|---|
| Published lists by status/order | `(status, displayOrder)` on each content table | indexed |
| `mediaIds @> ARRAY[id]` | GIN (PR #4) | Bitmap Index Scan on production (`EXPLAIN`, 7 Dec) |
| Duplicate upload `sha256 =` | unique B-tree (PR #4) | Index Scan |
| Activity log by time / action / type | `(createdAt)`, `(action, createdAt)`, `(entityType, createdAt)` | indexed |
| Rate limit `(key, createdAt)` | composite | indexed |

- **N+1:** none on public pages (8 constant queries). The admin list pages use `include`/`select` with relations.
- **Raw SQL:** one tagged `$queryRaw\`SELECT 1\`` (`scripts/check-database.ts:14`); no unsafe raw SQL.
- **Connection pooling:** node-postgres pool per process, validated size, 10 s connect and idle
  timeouts (PR #4). Runtime uses Supabase's transaction pooler (6543); migrations use `DIRECT_URL`.

## 4.4 Transactions and concurrency

| Concern | Implementation | Verification |
|---|---|---|
| Atomic publish (revision + state + activity) | `$transaction` | db tests |
| Lost updates on draft saves | `update where {id, version}` (atomic compare-and-set) | VERIFIED: "rejects a stale version" |
| Lost updates on lifecycle ops | check in `load()` (`engine.ts:26`), unconditional `setState` (`adapters.ts:62`) | THEORETICAL RISK: 20/20 concurrent runs safe; not guaranteed under READ COMMITTED |
| Duplicate records | Unique constraints; upload race | VERIFIED FAIL on `main` (8 records from 8 uploads) → fixed in PR #4 |
| Isolation level | Default READ COMMITTED; no explicit locking | code review |
| Rollback | Interactive transactions roll back on throw; the stored file is deleted on failure | media test |
| Deadlocks | Single-row updates per transaction; no observed deadlocks | code review |

## 4.5 Data protection and recovery

| Item | State | Status |
|---|---|---|
| Encryption in transit | `sslmode=verify-full` + pinned Supabase root CA (`certs/`) | VERIFIED (connections succeed; TLS errors when the CA is removed were seen in the setup) |
| Encryption at rest | Supabase-managed | NOT VERIFIED (provider claim) |
| Least privilege | App connects as the project's `postgres` role through the pooler; RLS blocks the public API roles | PARTIALLY IMPLEMENTED: a dedicated least-privilege role is not configured |
| Secrets | Connection strings only in env / platform settings | VERIFIED (git grep) |
| Backups | Supabase daily backups (provider); manual `pg_dump` before releases documented (08 §7) | CODE REVIEW ONLY (documented) |
| Restore capability | Procedure documented; **never rehearsed** against the hosted project | NOT VERIFIED |
| RPO / RTO | Not defined | NOT IMPLEMENTED |
| Migrations | Forward-only, no drift (diff = empty), applied via `migrate deploy` | VERIFIED PASS |
| Migration rollback | Restore from the pre-release dump (documented); no down-migrations | CODE REVIEW ONLY |
| Dev / test / prod separation | Separate local test DB (`_test` suffix enforced by tests), local dev DB, Supabase prod | VERIFIED |
| Retention | Login attempts purged after the retention window | code review |

## Findings

| ID | Severity | Status | Summary |
|---|---|---|---|
| DB-1 | P1 | VERIFIED FAIL → Fixed in PR #4 (constraint live in production) | Duplicate-upload race (no unique `sha256`) |
| DB-2 | P2 | VERIFIED → Fixed in PR #4 | Missing GIN and `sha256` indexes (342× / 118× at scale) |
| DB-3 | P1 (for go-live) | NOT VERIFIED | Restore never rehearsed; RPO/RTO undefined |
| DB-4 | P3 | THEORETICAL RISK | Lifecycle writes not version-conditional (PL-2) |
| DB-5 | P3 | CODE REVIEW | App uses the owner `postgres` role; create a least-privilege role |
| DB-6 | P2 (ops) | VERIFIED (prod incident) | Session pooler (15 clients) exhausted by Vercel/Render: `EMAXCONNSESSION`. Docs fixed (PR #3); Vercel moved to 6543; Render still to redeploy |
