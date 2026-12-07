# 07 — Testing and debugging

**Score: 8.5 / 10** · Evidence: suites executed locally and in CI; independent temporary probes. Coverage: NOT VERIFIED.

## 6.1 Inventory

| Type | Location | Files | Appropriate? |
|---|---|---|---|
| Unit | `tests/unit` | 16 | yes: schemas, routing, env, pool, security headers, auth paths |
| Component (jsdom) | `tests/component` | 6 | yes: pages, shared components, navigation loader |
| Integration (parity with the original static site) | `tests/integration` | 2 | yes: output and SEO parity |
| Database (real PostgreSQL) | `tests/db` | 7 | yes: auth, publishing, media, import, schema security, account, preview |
| End-to-end (Playwright) | `tests/e2e` | 12 + journeys | yes: pages, interactions, SEO, security headers, admin CRUD, responsive |
| Visual / CSS / SEO parity (Python) | `tests/visual` | 6 scripts | yes (migration safety) |
| Concurrency | `media.test.ts` (PR #4) | 1 test | partial: no lifecycle concurrency test |
| Accessibility | focus and keyboard assertions in 3+ specs | — | partial: no axe |
| Performance | `scripts/bench-media-indexes.ts` (manual) | — | partial: not in CI |
| Security | `security.spec.ts` (5), `schema-security.test.ts`, auth tests | — | yes |

## 6.4 Execution report (this audit)

| Suite | Command | Executed | Passed | Failed | Skipped | Blocked | Duration | Coverage |
|---|---|---|---|---|---|---|---|---|
| Unit + component + integration | `npm test` | 281 | 281 | 0 | 0 | 0 | not recorded | NOT VERIFIED |
| Database | `npm run test:db` | 35 | 35 | 0 | 0 | 0 | not recorded | NOT VERIFIED |
| e2e Edge + journeys | `npx playwright test --project=edge --project=journeys` | 157 | 157 | 0 | 0 | 0 | 1.1 min | — |
| e2e admin content ×5 (Edge) | `--repeat-each=5` | 60 | 60 | 0 | 0 | 0 | 1.1 min | — |
| e2e Firefox (local) | `--project=firefox` | 0 | — | — | — | **5 blocked** (`spawn UNKNOWN`) | — | — |
| e2e Firefox, WebKit, Edge (CI, PR #4) | GitHub Actions | all | pass | 0 | — | — | 2m44s–3m28s per job | — |
| Static gates | typecheck, lint, validate ×2 | 4 | 4 | 0 | — | — | — | — |

On `main` (before PR #4): `admin-content.spec.ts --repeat-each=5` gave **56 passed, 4 failed**
(consultant test, fixed name).

## 6.2 Test quality

| Criterion | Evidence | Assessment |
|---|---|---|
| Real behaviour, not mocks | db tests hit PostgreSQL; e2e runs the production build over HTTPS | Strong |
| Isolation | db tests reset and seed per test; `_test` database name enforced; file parallelism off | Strong |
| Determinism | Two flaky e2e tests found and fixed in PR #4 (navigation during refresh; fixed name colliding on retry) | Was weak; now fixed |
| Negative and authorisation scenarios | wrong password, lockout, redirects, private media, stale versions, CSP violations | Strong |
| Boundary values | Pool sizes, upload limits, slug locking | Good |
| Skipped or disabled tests | none (`grep .skip/.only/fixme`) | Pass |
| Mocking | The S3 driver is only tested with a fake client | Gap (real bucket NOT VERIFIED) |

## 6.3 Coverage

**NOT VERIFIED.** No coverage provider is installed (`@vitest/coverage-v8` absent), and installing
one would change `package.json`, which the audit rules forbid without approval. Untested-by-design
or weakly tested critical areas found by review:
- the S3 driver against a real bucket;
- concurrent lifecycle operations (PL-2);
- error-boundary behaviour (none exists);
- a restore from backup.

## 6.5 Independent verification (temporary, deleted after running)

| Probe | Method | Result |
|---|---|---|
| Duplicate-upload race (on `main` code) | 8 concurrent identical uploads × 10 rounds | **Reproduced:** rows per round `1,8,8,8,8,8,8,8,8,8` |
| Lifecycle race | concurrent unpublish + archive, same version × 20 | Not reproduced: 20/20 `true/false`, final `DRAFT v3` |
| Access control | curl without session, forged cookie, forged action | 307 / 307 / 400 |
| Path traversal, unknown media | curl | 404 / 404 |
| Error page leakage | 404 body grep for stack/Prisma | 0 matches |

## 6.6 Debugging and error management

| Item | State | Status |
|---|---|---|
| Structured logging | Two `console.error` calls (`instrumentation.ts:11`, `public-content.ts:48`); platform stdout | NOT IMPLEMENTED (structured) |
| Error boundaries | none (`error.tsx` absent) | VERIFIED FAIL (WT-1) |
| Correlation IDs | Vercel `x-vercel-id` only; none in app logs | NOT IMPLEMENTED |
| Error monitoring | none | NOT IMPLEMENTED |
| Safe production errors | No stack traces in responses; generic sign-in errors | VERIFIED PASS |
| Audit trail | `activity_log` for every admin change, sign-in and failure | VERIFIED PASS |
| Root-cause practice | Each defect in PR #4: reproduction → failing test → fix → regression run | VERIFIED |

### Verified bugs (problem → reproduction → root cause → fix → test)

1. **Duplicate-upload race.**
   - Problem: N identical concurrent uploads create N records and N stored files.
   - Reproduction: probe above; expected 1 record, actual 8.
   - Root cause: check-then-insert with no unique constraint (`main:media.ts:74-81`).
   - Fix: unique `sha256` plus a P2002 fallback to the winning record (PR #4).
   - Regression test: `media.test.ts` "keeps one record …".
2. **Unvalidated pool size.**
   - Problem: `DATABASE_POOL_MAX=""` gives 0, and `"abc"` gives NaN.
   - Root cause: `Number()` without validation (`main:client.ts:16`).
   - Fix: `pool.ts`.
   - Regression test: `db-pool.test.ts`, 8 tests.
3. **Flaky e2e (Firefox).**
   - Problem: intermittent `NS_BINDING_ABORTED`.
   - Root cause: `page.goto` during the `router.refresh()` transition (`main:admin-content.spec.ts:90`).
   - Fix: wait for `form[aria-busy]` to clear.
   - Verification: CI Firefox pass.
4. **Retry-hostile e2e.**
   - Problem: the consultant test failed on any repeat.
   - Root cause: a fixed name collides on slug (`main:admin-content.spec.ts:99`).
   - Fix: a unique name.
   - Verification: 60/60.
5. **Benchmark script bug (found in this audit).**
   - Problem: the "before" measurement used the index.
   - Root cause: unquoted identifier lowercased by PostgreSQL.
   - Fix: quote the names (PR #4, `1e53879`).
   - Verification: re-run shows a Seq Scan before.
