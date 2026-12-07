# 00 — Executive summary

**Subject:** SDMC Next.js application, branch `audit/engineering-fundamentals` at `1e53879` (PR #4
open; `main` at the PR's base). **Date:** 7 December 2026. **Mode:** read-only audit. The
application code was not changed by this audit. Temporary probes ran against the isolated `_test`
database and were deleted afterwards. Production was accessed with passive reads only.

## Verdict

| Measure | Result |
|---|---|
| Six core fundamentals | **81.1 / 100** |
| Extended fundamentals | **73.0 / 100** |
| **Overall weighted score** | **78.7 / 100** (good, with manageable limitations) |
| Confidence | Medium-high (≈ 78% evidence coverage) |
| P0 blockers | None |
| Go-live P1 | Restore rehearsal (DB-3); monitoring and alerting (OBS-1) |
| Production readiness | Staging / soft launch: yes. Production: conditionally (see 11) |

## Report index

| File | Content |
|---|---|
| 01 | Baseline: stack, commands, verified build and test state |
| 02–07 | Core fundamentals: logic, DSA, web, database, version control, testing |
| 08–11 | Architecture, security, performance, production readiness |
| 12 | Technical debt register |
| 13 | Weighted scorecard |
| 14 | Remediation roadmap (Phases A–G) |
| 15 | Interview preparation (20 Q&A) |
| `diagrams/` | Architecture (context, deployment, components, sequences) and ER diagrams |
| `evidence/` | Load test, index benchmark, complexity scan |

## Answers to the final questions

**1. Has the project correctly implemented the six core fundamentals?**
Yes, substantially. All six are implemented and backed by executed evidence: 473 automated tests
pass locally, and CI passes in three browsers. Version Control is the weakest core area (6.5/10).
That reflects process controls, not code.

**2. Strongly implemented:**
- Program Logic (8.5);
- Web Technologies (8.5);
- Testing and Debugging (8.5);
- Database Engineering (8.0);
- Data Structures and Algorithms (8.0);
- also Architecture (8.5) and Documentation (9.0).

**3. Partially implemented:**
- Version Control: no branch protection, monolithic first commit, rewritten dates.
- Requirements: some are inferred, not confirmed.
- DevOps: Render is down, Docker is unbuilt, deploys are ungated.
- Scalability: only 10-client load tested.
- Error handling: no error boundary.
- Accessibility verification.

**4. Missing:**
- observability (error tracking, metrics, alerting);
- a rehearsed backup restore;
- coverage measurement;
- two-factor sign-in;
- lead capture on the consultation form (a pending business decision).

**5. Verified defects:**

| Defect | Status |
|---|---|
| Duplicate-upload race (PL-1/DB-1) | Fixed in PR #4 |
| Unvalidated pool size (PL-3) | Fixed in PR #4 |
| Missing indexes (DB-2) | Fixed in PR #4 |
| `effect` advisory (SEC-1) | Fixed in PR #4 |
| Two flaky e2e tests | Fixed in PR #4 |
| Benchmark identifier bug | Fixed in PR #4 |
| No error boundary (WT-1) | Open |
| No branch protection (VC-1) | Open |
| Stale deployment guide (DOC-1) | Open |
| Session-pooler exhaustion (DB-6) | Vercel fixed; Render still 502 |

**6. Unverified:**
- code coverage;
- Lighthouse and axe accessibility;
- local Firefox and WebKit runs (CI covers them);
- production latency and load;
- backup restore;
- encryption at rest (provider claim);
- the real S3 bucket;
- the Docker image build;
- a full-history secret scan;
- the lifecycle race (PL-2), which remains theoretical: 0 of 20 runs reproduced it.

**7. Is the architecture appropriate?** Yes. A modular monolith with enforced boundaries fits a
single-owner content site. It is stateless and deploys to serverless or container platforms.

**8. Is it unnecessarily complicated?** No. There is no DI container, event bus or microservice
split. Complexity is local: three hotspot functions (PL-4).

**9. Secure enough for its environment?** Yes for a single-admin marketing site. Access control,
CSRF, XSS, SQL injection, upload and RLS controls were all verified, and no exploitable vulnerability
was found. 2FA is recommended before go-live. An independent penetration test is advisable before
the site handles personal data.

**10. Maintainable?** Yes (8.0). It has strict types, boundaries, consistent patterns, extensive
docs, and a test suite that makes refactoring safe.

**11. Suitable for production?** Conditionally. It is suitable for a soft launch now (Vercel is
live). Before relying on it fully:
- merge PR #4;
- rehearse a restore;
- add alerting;
- add error boundaries;
- protect `main`;
- fix or retire Render.

**12. Can it demonstrate professional knowledge in an interview?** Yes. It demonstrates concurrency
control, schema design, security layering, testing strategy and evidence-driven debugging (see 15).
Authorship of individual parts cannot be verified from Git, so it should be presented as what the
project does, not as personal claims.

**13. The ten most important improvements:**
1. Merge PR #4.
2. Rehearse a restore and define RPO and RTO.
3. Add uptime checks, error tracking and alerting.
4. Add branded error boundaries.
5. Turn on branch protection and gate Vercel deploys on CI.
6. Add 2FA for the Owner.
7. Fix or retire the Render service.
8. Make lifecycle writes version-conditional.
9. Add coverage reporting and axe checks.
10. Cache the published snapshot, then load-test staging.

**14. Verified engineering score:** **78.7 / 100**. This includes PR #4's fixes, which are verified
on the branch but not yet merged. Measured on `main` alone, the score is about 77.5.

**15. Limitations of this assessment:**
- No coverage tool could be added without changing dependencies.
- No production load or penetration testing was done.
- Local Firefox and WebKit runs fail to launch (CI covers them).
- Load tests ran on one developer machine.
- Production was observed read-only.
- Render logs were unavailable.
- Requirements are partly inferred.
- Git history cannot attribute authorship.
- The same assessor wrote the PR #4 fixes. An independent review would reduce that bias.
