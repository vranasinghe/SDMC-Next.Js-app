# 02 — Program logic

**Score: 8.5 / 10** · Evidence: verified by tests and reproduction, plus code review.

## 1.1 Basic programming concepts

| Concept | Assessment | Evidence | Status |
|---|---|---|---|
| Type safety | TypeScript `strict`; generated Prisma types; Zod-inferred input types; `typecheck` gate in CI | `tsconfig.json`, `npm run typecheck` exit 0 | VERIFIED PASS |
| Error handling | Expected failures are values (`SaveResult`, `OpResult` with `ok:false`, field errors), not exceptions; unexpected errors propagate to Next.js | `src/server/content/common.ts:20` maps P2002 to a field error; `src/server/publishing/engine.ts:17` | CODE REVIEW ONLY |
| Async / promises | `Promise.all` for independent queries; interactive transactions; no floating promises found (lint `no-floating-promises` not enabled, though) | `src/server/publishing/public-content.ts:34-42` | CODE REVIEW ONLY |
| Null handling | `nullable()` schemas, explicit `?? []` defaults, `findUnique` + not-found results | `schemas.ts:199`, `public-content.ts` | CODE REVIEW ONLY |
| Input validation | Every admin input parsed with Zod on the server; client validation is a convenience only | `src/server/content/schemas.ts`; 26 actions | VERIFIED PASS (db tests) |
| Output validation | Published snapshots are re-validated on read; invalid ones are skipped and logged, never rendered | `public-content.ts:48` | VERIFIED PASS (db tests) |
| Resource cleanup | Stored file is deleted if the database insert fails | `src/server/content/media.ts` (catch block) | VERIFIED PASS (media test) |
| Configuration parsing | `Number(process.env.DATABASE_POOL_MAX ?? 10)` turned `""` into 0 and `"abc"` into NaN | `main:src/server/db/client.ts:16` | VERIFIED FAIL → fixed in PR #4 (`pool.ts`, 8 tests) |

## 1.2 Business logic

| Rule | Server-enforced? | Evidence | Status |
|---|---|---|---|
| Only the Owner can change content | Yes: `requireAdmin()` in all 26 actions and 26/27 admin pages (the 27th is the data-less 404) | script check; black-box: `/admin` → 307 to login, forged cookie → 307 | VERIFIED PASS |
| No public registration; password reset only on the server | Yes | `scripts/create-owner.ts`, `src/server/auth/owner.ts` | CODE REVIEW ONLY |
| Draft → preview → publish → unpublish → archive → restore | Yes, in `publishing/engine.ts`; each op checks the current status | db tests `publishing.test.ts` | VERIFIED PASS |
| Publishing requires a complete, valid draft | Yes: schema plus adapter `check()` names the missing fields | e2e "industry … publication explains what is missing" | VERIFIED PASS |
| Slug locked after first publication | Yes | `publishing.test.ts` "locks the slug" | VERIFIED PASS |
| Concurrent edits (two tabs) | Draft saves: atomic compare-and-set `update where {id, version}` | `services.ts:91` etc.; test "rejects a stale version" | VERIFIED PASS |
| Concurrent lifecycle ops | Version checked in `load()` (`engine.ts:26`), but `setState` writes `where {id}` only (`adapters.ts:62,102,135,165,199`) | 20 concurrent unpublish+archive runs: always one conflict, no lost update | THEORETICAL RISK (see PL-2) |
| Duplicate image upload | Check-then-insert without a constraint | 8 concurrent identical uploads → 8 records in 9/10 runs | VERIFIED FAIL → fixed in PR #4 |
| Images in use cannot be deleted | `Restrict` foreign keys + revision `mediaIds` check | `media.test.ts` | VERIFIED PASS |
| Private images stay private until published content uses them | `isPublicMedia()` + `getAdmin()` in `/media` route | black-box 404; `media.test.ts` | VERIFIED PASS |
| Consultation form | Validates client-side but **sends nothing** (no approved backend) | `src/modules/consultation/ConsultationForm.tsx:83` | PARTIALLY IMPLEMENTED (by decision) |
| Sign-in brute force | Per account and per address budgets, recorded attempts | `rate-limit.ts`; e2e "repeated failures pause signing in" | VERIFIED PASS |

## 1.3 Code quality (measured)

Read-only ESLint scan (`evidence/complexity-scan.md`): 24 functions above complexity 12, and 15 functions over 80 lines.

| Hotspot | Measurement | Comment |
|---|---|---|
| `src/config/rules.ts:36` `checkRules` | complexity 56 | Build-time content rules in one function. Correct (tested), but hard to extend: split per rule group |
| `src/components/admin/editor/EditorShell.tsx:36` | complexity 38 | Many conditional UI states; candidate for small subcomponents |
| `src/server/seed/import-config.ts:29` | complexity 27 | One-off import; acceptable |
| `src/app/admin/(panel)/page.tsx:32` `DashboardPage` | 171 lines | Presentation-only, but long |
| `src/app/admin/(panel)/faqs/page.tsx:23`, `services/page.tsx:20` | 95–98 lines, complexity 21 | List pages mix filtering and markup |

Positive measurements: 0 runtime import cycles across 219 modules; 0 unused runtime dependencies;
no `.skip`/`.only` in tests; no `any`-driven escapes found by lint.

## 1.4 Design principles

| Principle | Evidence | Assessment |
|---|---|---|
| Separation of concerns | `app` (routes) → `server` (rules, data); ESLint boundary rules in `eslint.config.mjs` | Strong |
| DRY | Shared `common.ts` failure helpers, adapters per content type, one editor shell | Good; list pages repeat filter markup |
| KISS / YAGNI | One deployable, no queues or caches, no speculative abstractions | Strong |
| SRP | Most modules focused; `checkRules` and `EditorShell` do too much | Good, with 2 hotspots |
| Fail fast | Env validated at startup; SDMC_ENV mismatch stops the server (`instrumentation.ts:11`); pool size validated (PR #4) | Strong |
| Defensive programming | Snapshots re-validated on read; file names sanitised; ids regex-checked in `/media` | Strong |

## 1.5 Findings

| ID | Severity | Status | Location | Summary |
|---|---|---|---|---|
| PL-1 | P1 | VERIFIED FAIL → Fixed in PR #4 | `main:src/server/content/media.ts:74-81` | Duplicate-upload race (see 12, B-1) |
| PL-2 | P3 | THEORETICAL RISK | `src/server/publishing/engine.ts:26`, `adapters.ts:62` | Lifecycle writes are not version-conditional. A concurrent op that reads before the other commits could overwrite it. Not reproduced (20/20 runs safe); one editor makes it unlikely. Fix: `update where {id, version}`, map P2025 to `CONFLICT` |
| PL-3 | P2 | VERIFIED FAIL → Fixed in PR #4 | `main:src/server/db/client.ts:16` | Unvalidated `DATABASE_POOL_MAX` |
| PL-4 | P3 | VERIFIED (measured) | `rules.ts:36`, `EditorShell.tsx:36` | Complexity hotspots |
| PL-5 | P2 | PARTIALLY IMPLEMENTED | `ConsultationForm.tsx:83` | Lead capture does not exist yet (business decision pending) |

**Regression tests required:** PL-1 and PL-3 have them (PR #4). PL-2 needs a db test that pauses one
transaction between read and write. That needs a test seam, because timing alone did not trigger it.
