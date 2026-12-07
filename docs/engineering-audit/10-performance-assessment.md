# 10 — Performance assessment

Measured results are in `03-data-structures-algorithms.md` §2.4 and `evidence/`. This file keeps
**measured** and **theoretical** results separate.

## Measured (local, production build, test database with real content)

| Metric | Value |
|---|---|
| Home page, serial | p50 27.4 ms · p95 35.1 ms · p99 40.4 ms |
| Service page, serial | p50 14.8 ms · p95 17.8 ms · p99 18.5 ms |
| Home page, 10 concurrent | p50 257 ms · p95 288 ms · p99 320 ms · 39 req/s |
| Service page, 10 concurrent | p50 144 ms · p95 165 ms · p99 174 ms · 70 req/s |
| Published-content load (8 queries) | p50 1.6 ms · p95 3.6 ms · p99 4.6 ms |
| `robots.txt` (no DB) | p50 5.4 ms · 1,796 req/s |
| Server memory after the run | 506 MB working set |
| Index benefit at 50k revisions / 20k assets | 342.5× (GIN), 117.8× (sha256) |

**Interpretation.** Server rendering dominates request time, not data access. One Node.js process
serves roughly 40–70 dynamic pages per second on this machine. Concurrency adds queueing latency.

## Theoretical (not measured)

- Production latency adds the Vercel (hnd1) → Supabase (ap-northeast-1) round trip per query batch.
  The two are co-located in Tokyo, so it should be small. **NOT VERIFIED.**
- Vercel scales functions horizontally, so throughput is not limited to one process. The database
  pooler's capacity then becomes the constraint: the transaction pooler shares connections, and the
  session pooler is limited to 15 clients (observed `EMAXCONNSESSION`).
- The published snapshot grows linearly with content. With caching it would become independent of
  traffic.

## Not measured

Lighthouse lab scores, Core Web Vitals field data, CPU per request, sustained-load memory, and
production load. All are **NOT VERIFIED**.
