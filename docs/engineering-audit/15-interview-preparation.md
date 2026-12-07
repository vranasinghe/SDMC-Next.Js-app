# 15 — Interview preparation

Authorship note: the repository's history cannot verify who wrote which part (the first commit adds
399 files at once, and author dates were set manually). The answers below describe **what the
implementation does and why**. They do not claim personal authorship. Present them as "this project
does X because Y", and be ready to explain any part you did not write yourself.

## Concepts the project genuinely demonstrates

- Server-side validation and authorisation on every mutation.
- Optimistic concurrency control.
- Immutable revision history with draft and published states.
- A normalised relational schema with constraints and indexes.
- Forward-only migrations.
- Row-level security as defence in depth.
- Nonce-based CSP and security headers.
- Session-based authentication with rate limiting.
- A strategy-pattern storage abstraction.
- Dependency injection by parameter for testability.
- A layered modular monolith with lint-enforced boundaries.
- A test pyramid that uses a real database and real browsers.
- CI across three browser engines.
- Infrastructure as code.
- A reproduce → test → fix → regress practice for defects.

## Concepts it does not demonstrate

- Observability (metrics, tracing, alerting).
- Caching strategy.
- Message queues and background jobs.
- Multi-tenant design.
- Horizontal-scale load testing.
- Feature flags.
- Coverage-driven testing.
- Accessibility automation.
- Disaster-recovery drills.
- Two-factor authentication.

## 20 questions with evidence-based answers

1. **Describe the architecture.** A layered modular monolith on the Next.js App Router. Routes are
   thin; business rules live in `src/server/*`; data access goes through Prisma. ESLint rules forbid
   upward imports, and a scan found 0 cycles in 219 modules. A monolith fits one small team and one
   site, and microservices would add only operational cost.
2. **Why Server Actions instead of a REST API?** There is no external client. Actions give typed
   calls, built-in Origin checking against CSRF, and fewer endpoints to secure. Each of the 26
   actions calls `requireAdmin()` itself; the proxy redirect is only the first layer.
3. **How do you stop two tabs overwriting each other?** Optimistic locking. Every draft row has a
   `version`; saves run `update where {id, version}`, and a mismatch returns a "changed elsewhere"
   result. Known limitation: lifecycle operations check the version in a separate read (PL-2).
4. **How does publishing work?** Edits create immutable `content_revision` rows. Publishing copies
   a validated snapshot to the published pointer. History and restore come from the revision chain.
   The public site reads only published snapshots and skips invalid ones.
5. **Tell me about a concurrency bug.** Duplicate uploads: the code checked for an existing hash,
   then inserted, with no unique constraint. 8 concurrent identical uploads gave 8 records. The fix
   was a unique index on `sha256` plus catching P2002 and returning the winning record. The
   regression test runs 8 concurrent uploads and expects one record, one file and one log entry.
6. **Why did production fail with `EMAXCONNSESSION`?** Serverless instances each opened pools
   against Supabase's session pooler, which allows 15 clients. Switching to the transaction pooler
   (port 6543) and bounding the pool size fixed it.
7. **How is the database secured?** RLS is enabled with no public policies, so Supabase's public
   API can read nothing. TLS uses `verify-full` with a pinned CA. Prisma parameterises every query.
   A remaining improvement is a least-privilege runtime role.
8. **Which indexes did you add, and how do you know they help?** A GIN index on
   `content_revision.mediaIds` (Prisma's `has` compiles to `@>`) and a unique index on `sha256`.
   A rolled-back benchmark measured 342.5× and 117.8× speed-ups at 50k/20k rows. A quoting bug in
   the first benchmark was caught by checking the query plan.
9. **How do you prevent XSS?** React escaping, a per-request nonce CSP set in `proxy.ts`, and only
   two `dangerouslySetInnerHTML` uses: a constant script, and JSON-LD with `<` escaped.
10. **How are uploads made safe?** Size and pixel limits; sharp re-encodes the bytes, so the format
    comes from the content rather than the filename; random storage keys; `nosniff`; private by default.
11. **How is authentication done?** Better Auth with scrypt hashes, database sessions (8 h idle,
    24 h absolute), `__Secure-` HttpOnly cookies, generic error messages, and per-account and
    per-address rate limits. There is no self-registration.
12. **What is your test strategy?** 281 unit/component/integration tests, 35 tests against real
    PostgreSQL, and 157 Playwright tests including 20 user journeys. CI runs Edge, Firefox and WebKit.
    Gaps: coverage is unmeasured and there are no accessibility scans.
13. **How did you handle flaky tests?** Each one was diagnosed instead of retried. One navigated
    during a `router.refresh()` transition, fixed by waiting for `aria-busy` to clear. The other used
    a fixed name that collided on retry. Verified with 60/60 repeats.
14. **What design patterns are used?** Strategy/Adapter: the `StorageDriver` with `fs` and `s3`
    implementations, and the publishing adapters per content type. Also a Facade
    (`loadPublishedContent`), Middleware (`proxy.ts`) and DI by parameter. All solve real variation;
    none is decorative.
15. **What would you change for 10× traffic?** Cache the published snapshot and revalidate on
    publish, since SSR dominates latency. Keep the transaction pooler with small pools. Add
    monitoring first, so the effect can be measured.
16. **How do you deploy and roll back?** One build per environment (`SDMC_ENV` checked at start),
    with Vercel and Render configured in code. Rollback is the platform's instant rollback, and
    migrations are forward-only with a pre-release dump. Restore has not been rehearsed (DB-3).
17. **What is the weakest area?** Observability: no error tracking, uptime checks or alerts. Both
    production incidents were found manually.
18. **What did you trade off?** Visual parity with the original static site, by keeping legacy
    CSS. Simplicity, by using a monolith and no cache. Runtime cost, by rendering per request. All
    are fine at this traffic level.
19. **How is complexity controlled?** Strict TypeScript, boundary lint rules and small modules.
    Measured hotspots remain: `checkRules` at complexity 56 and `EditorShell` at 38.
20. **How would you prove the system is production-ready?** Merge the verified fixes, rehearse a
    restore, add alerting and an error boundary, protect `main`, load-test staging, then re-run the
    full verification set and record the evidence.
