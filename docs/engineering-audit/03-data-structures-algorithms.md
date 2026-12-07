# 03 — Data structures and algorithms

**Score: 8.0 / 10** · Evidence: measured benchmarks plus code review.

## 2.1 Data structure inventory

| Structure | Where | Why | Access pattern | Time | Assessment |
|---|---|---|---|---|---|
| `Map<id, slug>` | `public-content.ts` `serviceSlugById`, `categoryById`, `categoryTitleById` | Resolve relations inside snapshots | lookup per reference | O(1) average | Appropriate |
| `Map<id, MediaAsset>` | `public-content.ts:73` | Join media to snapshots after one batched `IN` query | lookup | O(1) | Appropriate; avoids N+1 |
| `Set<string>` of media ids | `public-content.ts` | De-duplicate ids before the `IN` query | insert and has | O(1) | Appropriate |
| `Map<serviceId, Faq[]>` | `public-content.ts` (PR #4) | Group FAQs once | build O(F), lookup O(1) | O(S+F) | Replaces O(S×F) filtering |
| Arrays | Ordered content lists (`displayOrder` from SQL) | Order matters, small n | iteration | O(n) | Appropriate |
| `string[]` column + GIN | `content_revision.mediaIds` | "Which revisions use image X" | containment `@>` | index lookup (PR #4) | Appropriate for this access pattern |
| React `cache()` | per-request memoisation of the snapshot | One load shared by layout, page and metadata | per request | O(1) after first | Appropriate |

Stacks, queues, trees, graphs and heaps are **not applicable**: there is no scheduling, traversal
or priority processing in the domain. The service "related to" relation is a directed graph, but it
is only read one hop deep.

## 2.2 / 2.3 Algorithms and complexity

| Operation | Location | Before | After | Notes |
|---|---|---|---|---|
| Published snapshot load | `loadPublishedContent` | 8 queries (constant), O(n) mapping | same | No N+1: relations resolved through Maps |
| FAQ grouping per service | `public-content.ts` | **O(S×F)**, done 3× (`main:112,141,168`) | O(S+F) | Fixed in PR #4 |
| Public image visibility | `isPublicMedia` | Seq scan, O(R) per request | GIN index, ~O(log R + k) | Fixed in PR #4 |
| Upload duplicate check | `uploadMedia` | Seq scan O(M) | B-tree unique, O(log M) | Fixed in PR #4 |
| Activity log, media library | `activity-log.ts:53`, `media.ts:21` | `skip/take` pagination, indexed `createdAt` | — | Offset pagination degrades at large offsets; fine at expected volumes |
| Login attempts | `rate-limit.ts:31` | indexed `(key, createdAt)`, retention purge | — | Bounded table |
| Category reassignment | `services.ts:196` | loop of updates in one transaction, O(k) queries | — | k ≤ 11; acceptable |
| Content rules | `config/rules.ts` | linear passes over config at build time | — | Not on the request path |

Unbounded operations: `findMany` without `take` exists only for bounded domain lists (≤ 11
services, ≤ 29 FAQs, option lists) and for the published snapshot. The snapshot grows linearly with
published content. That is acceptable for a brochure site, but it is the first thing to cache if
content grows into the thousands.

## 2.4 Benchmarks (measured)

**Methodology.** Local PostgreSQL test database. For SQL: synthetic rows inside a rolled-back
transaction, median of 7 `EXPLAIN ANALYZE` runs, the exact SQL Prisma generates (verified with
query logging). For JS: median of 9 × 1,000 iterations after warm-up, with outputs checked equal.
For HTTP: the production build (`.next/standalone`) on 127.0.0.1 against the test database
seeded with the real content (11 services, 29 FAQs, 47 revisions).

### Index benchmark (`scripts/bench-media-indexes.ts`, `evidence/media-index-benchmark.md`)

| Size | Query | Before | After | Speed-up |
|---|---|---|---|---|
| 50,000 revisions / 20,000 assets | `mediaIds @> ARRAY[id]` | 5.822 ms (Seq Scan) | 0.017 ms (GIN) | 342.5× |
| | `sha256 = $1` | 0.589 ms (Seq Scan) | 0.005 ms (Index Scan) | 117.8× |
| 500 revisions / 200 assets | `mediaIds @>` | 0.374 ms | 0.013 ms | 28.8× |
| | `sha256 =` | 0.113 ms | 0.010 ms | 11.3× |

During this audit the benchmark script itself was found to drop the index by an unquoted
(lowercased) name, so on an already-migrated database the "before" plan silently used the index.
It was fixed in PR #4 (`1e53879`) and re-run; the numbers above come from the corrected script.

### FAQ grouping (micro-benchmark)

| Size | Before | After | Speed-up |
|---|---|---|---|
| 11 × 40 (≈ today) | 4.31 µs | 1.34 µs | 3.2× |
| 50 × 500 | 239.69 µs | 7.55 µs | 31.7× |
| 200 × 2,000 | 2,719 µs | 25.26 µs | 107.7× |

At today's size the saving is about 3 µs per page, which is irrelevant to users. The value is
removing quadratic growth.

### HTTP latency (`evidence/load-test-results.md`)

| Route | Serial p50 / p95 / p99 | 10 concurrent: p50 / p95 / p99 | Throughput (10 conc.) |
|---|---|---|---|
| `/` | 27.4 / 35.1 / 40.4 ms | 257.3 / 288.0 / 320.2 ms | 39 req/s |
| `/services` | — | 240.5 / 276.6 / 301.8 ms | 41 req/s |
| `/services/tax-advisory` | 14.8 / 17.8 / 18.5 ms | 143.9 / 165.0 / 174.0 ms | 70 req/s |
| `/knowledge-centre` | — | 224.9 / 267.7 / 283.7 ms | 44 req/s |
| `/robots.txt` (no DB) | — | 5.4 / 7.3 / 8.0 ms | 1,796 req/s |
| unknown service (404) | — | 110.6 / 128.2 / 146.8 ms | 89 req/s |

Data loading (`loadPublishedContent`, 8 queries + mapping) measured directly: **p50 1.6 ms, p95 3.6 ms,
p99 4.6 ms**. Server rendering, not the database, dominates request time. Under 10 concurrent clients,
latency is mostly queueing on one Node.js process (CPU-bound SSR). Server memory after the run:
506 MB working set.

**Not measured:** production latency (the Vercel → Supabase round trip in Tokyo), CPU utilisation
per request, and memory under sustained load. No load testing against live systems was done.

## 2.5 Optimisation opportunities

| Opportunity | Benefit | Trade-off | Justified now? |
|---|---|---|---|
| Cache the published snapshot (tag, revalidate on publish) | Cuts the 8 queries per page; DB load becomes flat | Cache invalidation logic; must keep instant publishing | Not yet (DB time is 1.6 ms) |
| Static rendering of public pages with on-demand revalidation | Removes SSR cost per request (the measured bottleneck) | Larger change to `force-dynamic` and per-request CSP nonces | Only if traffic grows |
| Keyset pagination for the activity log | Constant cost at deep pages | Slightly more complex links | No (low volume) |
