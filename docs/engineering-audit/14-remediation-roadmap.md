# 14 — Prioritised remediation roadmap

Nothing here has been implemented by this audit. Prerequisite for every phase: merge PR #4, which
already fixes PL-1, PL-3, DB-2, SEC-1 and the flaky tests. Its migration is already applied in
production. No score improvement is promised; each phase must be re-verified.

## Phase A — Critical security and correctness

No P0 issue is open. Two items are recommended before go-live.

**A1 · Two-factor sign-in (SEC-2)**
- Problem: a leaked password gives full admin access.
- Changes: Better Auth two-factor plugin; enrolment page; recovery codes; schema migration.
- Files: `src/server/auth/*`, `src/app/admin/(auth)/*`, `prisma/schema.prisma`.
- Dependencies: none.
- Steps: add the plugin → migrate → enrolment UI → enforce for the Owner → update the user guide.
- Acceptance: sign-in requires a valid TOTP code; recovery codes work once each.
- Tests: db tests for verification; e2e for enrolment and sign-in.
- Benefit: removes the single-factor risk.

**A2 · Rate-limit header on Render (SEC-3)**
- Problem: limiting per address depends on a trusted client-IP header.
- Changes: confirm the header Render sets; configure it; document it.
- Files: auth configuration, `docs/admin/12_RENDER_DEPLOYMENT.md`.
- Acceptance: lockout triggers per real client on Render.
- Tests: unit test for header selection.

## Phase B — Business logic and data integrity

**B1 · Version-conditional lifecycle writes (PL-2 / DB-4)**
- Problem: `setState` writes `where {id}` after checking the version in a separate read.
- Changes: `updateMany({ where: { id, version } })`, and treat a count of 0 as a stale version.
- Files: `src/server/publishing/adapters.ts:62,102,135,165,199`, `engine.ts`.
- Steps: change the five adapters → return a stale result → surface the existing conflict message.
- Acceptance: of two concurrent lifecycle operations with the same version, exactly one succeeds.
- Tests: concurrent db test (unpublish + archive × 20).
- Benefit: closes the last theoretical lost-update path.

**B2 · Restore rehearsal and RPO/RTO (DB-3)**
- Problem: recovery has never been proven.
- Changes: runbook only; no code.
- Steps: `pg_dump` from production → restore into a scratch project → time it → verify counts → write it down.
- Acceptance: documented RPO and RTO, plus one successful timed restore.

**B3 · Lead capture (PL-5)**, after a business decision on the channel.
- Changes: Server Action, validation, spam protection, delivery.
- Files: `ConsultationForm.tsx`.
- Tests: unit tests for validation; e2e for submission.

## Phase C — Architecture and maintainability

**C1 · Split `checkRules` (complexity 56) into rule groups (PL-4)**
- Files: `src/config/rules.ts`.
- Acceptance: no function above complexity 15; `npm run validate` output unchanged.
- Tests: the existing validator tests, plus a snapshot of the rule output.

**C2 · Decompose `EditorShell` (complexity 38) and `DashboardPage` (171 lines)**
- Acceptance: the same e2e results; smaller components.
- Tests: the admin e2e suite and journeys.

**C3 · Least-privilege runtime role (SEC-5 / DB-5)**
- Changes: a role with DML on the app's tables only; migrations keep the owner role.
- Acceptance: the app runs; DDL fails for the runtime role.

## Phase D — Testing and regression coverage

**D1 · Coverage reporting (TST-1)**
- Changes: `@vitest/coverage-v8`, a CI artifact; threshold set after the first baseline.

**D2 · Accessibility checks (WT-2)**
- Changes: `@axe-core/playwright` on the home, service, contact and admin pages.
- Acceptance: no serious or critical violations.

**D3 · Real S3 integration test in staging (TST-2)**
- Acceptance: put/get/delete against the staging bucket.

## Phase E — Performance and scalability

**E1 · Cache the published snapshot**
- Problem: every public request renders and queries.
- Changes: cache the snapshot; revalidate on publish.
- Files: `public-content.ts`, publish actions.
- Acceptance: the public p50 under concurrency improves measurably; a publish shows up immediately.
- Tests: an e2e test that the published change appears; a load test re-run.

**E2 · Load test at production-like concurrency**, against staging only, with results recorded in `evidence/`.

## Phase F — Deployment and observability

**F1 · Monitoring (OBS-1)**
- Changes: uptime checks for `/` and `/admin/login`; error tracking; alert routing.
- Acceptance: a simulated outage sends an alert within 5 minutes.

**F2 · Error boundaries (WT-1)**
- Files: `src/app/error.tsx`, `global-error.tsx`, admin segment.
- Acceptance: a forced database failure shows the branded page with a retry option.
- Tests: an e2e test with the database unreachable.

**F3 · Branch protection and gated deploys (VC-1, VC-3)**
- Changes: settings only.
- Acceptance: a direct push to `main` is rejected; Vercel waits for checks.

**F4 · Render: redeploy on 6543 or retire (DB-6)**
- Acceptance: Render returns 200, or the service is removed and the docs say so.

**F5 · Health endpoint that checks the database**, used by uptime monitoring rather than by the platform's liveness probe.

## Phase G — Documentation and final validation

**G1 · Fix DOC-1** (`08_DEPLOYMENT_GUIDE.md:20,169`).

**G2 · Release tags (VC-2)**, starting with `v1.0.0` at go-live.

**G3 · Secret scan of all history (SEC-7).**

**G4 · Re-run this audit's verification set**:
- typecheck, lint, unit, db, e2e (all browsers);
- load test;
- `npm audit`;
- record new evidence and re-score.
