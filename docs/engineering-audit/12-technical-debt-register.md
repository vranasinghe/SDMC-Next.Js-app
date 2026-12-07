# 12 — Technical debt register

Severity: P0 blocker · P1 must fix before go-live · P2 should fix soon · P3 planned improvement ·
P4 cosmetic. Complexity: S (< 1 day), M (1–3 days), L (> 3 days). The IDs match the phase reports.

## Open

| ID | Issue | Severity | Affected module | Impact | Recommended action | Complexity |
|---|---|---|---|---|---|---|
| DB-3 | Restore never rehearsed; RPO/RTO undefined | P1 (go-live) | Supabase operations | Unknown recovery time after data loss | Restore a dump into a scratch project; record the timings; write a runbook | S |
| OBS-1 | No error tracking, uptime checks or alerting | P1 (go-live) | Platform | Outages are found by people (Render 502, Vercel pool exhaustion) | Uptime monitor on `/` and `/admin/login`; error tracking; alerts | S–M |
| WT-1 | No `error.tsx` / `global-error.tsx` | P2 | `src/app` | A database outage shows the framework's generic page with no recovery path | Branded error boundaries for the public and admin segments | S |
| VC-1 | No branch protection; CI advisory | P2 | GitHub | A broken commit can reach production | Require PRs and CI checks on `main` | S |
| SEC-2 | Password-only admin sign-in | P2 | `src/server/auth` | Account takeover if the password leaks | TOTP 2FA (Better Auth plugin) | M |
| DB-6 | Render still configured for the session pooler / 502 | P2 (ops) | Render service | Second deployment is down | Redeploy with port 6543, or retire Render | S |
| PL-5 | Consultation form submits nowhere | P2 (business) | `ConsultationForm.tsx:83` | Leads are lost unless visitors phone or email | Decide the channel, then implement with spam protection | M |
| DOC-1 | Deployment guide references removed workflows | P3 | `docs/admin/08_DEPLOYMENT_GUIDE.md:20,169` | Misleads the operator | Point to `ci.yml`; remove the stale step | S |
| PL-2 / DB-4 | Lifecycle writes not version-conditional | P3 | `publishing/engine.ts`, `adapters.ts` | Theoretical lost update with concurrent editors | `updateMany where {id, version}` and check the count | S |
| PL-4 | Complexity hotspots (`checkRules` 56, `EditorShell` 38, `import-config` 27) | P3 | `src/config/rules.ts`, admin editor | Harder change and review | Split into rule groups / sub-components, guided by existing tests | M |
| WT-2 | No automated accessibility or Lighthouse checks | P3 | `tests/e2e` | Regressions go unnoticed | Add `@axe-core/playwright` to key pages | S |
| TST-1 | No coverage measurement | P3 | Test tooling | Untested paths are invisible | `@vitest/coverage-v8`; report, no hard gate at first | S |
| TST-2 | S3 driver tested only with a fake client | P3 | `src/server/storage/driver.ts` | Production storage behaviour unproven | One integration test against the real bucket in staging | S |
| SEC-3 | Rate limit relies on the platform's client-IP header | P3 | `src/server/auth` | Weaker limiting on a platform with a different header | Confirm the Render header; document it | S |
| SEC-4 / WT-3 | HSTS without `preload` | P3 | `next.config.ts` | No preload protection | Add once the final domain is fixed | S |
| SEC-5 / DB-5 | App connects as the owner role | P3 | Database | Over-privileged if the app is compromised | Least-privilege role for runtime | M |
| SEC-7 | Git history not scanned for secrets | P3 | Repository | Unknown historical leaks | Run gitleaks over all refs | S |
| VC-2 | Monolithic initial commit; no release tags | P3 | Git | No history for the original code; no named releases | Tag releases from now on | S |
| VC-3 | Vercel production deploys not gated on CI | P3 | Vercel | Unverified builds can go live | Enable the "wait for checks" setting, or protect `main` | S |
| VC-4 | Author dates set manually | P4 | Git | History is not a reliable timeline | None for the past; avoid in future | — |
| CSS-1 | Legacy vendor CSS kept for parity | P4 | `public/` styles | Larger CSS than needed | Leave until a redesign | L |

## Resolved during the audits (PR #4, not merged at the time of writing)

| ID | Issue | Evidence of fix |
|---|---|---|
| PL-1 / DB-1 / B-1 | Duplicate-upload race | Unique `sha256` + P2002 fallback; 8-concurrent test; constraint live in production |
| DB-2 | Missing GIN and `sha256` indexes | Migration applied; benchmark 342.5× / 117.8× |
| PL-3 | Unvalidated pool size | `pool.ts`; 8 unit tests |
| SEC-1 | `effect` high advisory | `overrides`; `npm audit` 0 |
| TST-3 | Two flaky e2e tests | 60/60 repeats; CI Firefox pass |
| TST-4 | Benchmark measured the wrong plan | Quoted identifiers (`1e53879`) |
