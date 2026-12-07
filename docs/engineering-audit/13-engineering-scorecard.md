# 13 — Engineering scorecard

Weights are those set by the audit brief. Weighted score = weight × score / 10. Rubric: above 8–9
strong professional; above 6–8 good with manageable limitations; above 2–4 weak. No category was
non-applicable, so no weight was redistributed. Unverified criteria were not counted as passes: they
lowered either the score or the evidence coverage.

## Core fundamentals (70%)

| Category | Weight | Score / 10 | Weighted | Evidence coverage | Status | Main findings |
|---|---:|---:|---:|---|---|---|
| Program Logic | 12 | 8.5 | 10.20 | 85% | VERIFIED PASS (1 defect fixed) | Server-side validation everywhere; optimistic locking on saves; upload race found and fixed; lifecycle race theoretical |
| Data Structures & Algorithms | 10 | 8.0 | 8.00 | 80% | VERIFIED PASS | Appropriate structures; FAQ grouping O(n·m) → O(n+m); index gains measured |
| Web Technologies | 15 | 8.5 | 12.75 | 75% | VERIFIED PASS / partial | Nonce CSP, headers, SEO parity, SSR; no error boundary; accessibility not tool-verified |
| Database Engineering | 12 | 8.0 | 9.60 | 80% | VERIFIED PASS / gaps | Normalised schema, constraints, RLS, migrations, indexes; restore unrehearsed |
| Version Control | 8 | 6.5 | 5.20 | 95% | VERIFIED (weak spots) | Conventional commits, PRs, CI; no branch protection, monolithic first commit, rewritten dates |
| Testing & Debugging | 13 | 8.5 | 11.05 | 70% | VERIFIED PASS | 473 automated checks pass; real DB and browsers; coverage NOT VERIFIED; no structured logging |
| **Subtotal** | **70** | | **56.80** | | | **81.1 / 100 on the core alone** |

## Extended fundamentals (30%)

| Category | Weight | Score / 10 | Weighted | Evidence coverage | Status | Main findings |
|---|---:|---:|---:|---|---|---|
| Software Architecture | 6 | 8.5 | 5.10 | 90% | VERIFIED | Modular monolith, lint-enforced boundaries, 0 cycles |
| OOP & Functional Design | 3 | 8.0 | 2.40 | 80% | CODE REVIEW ONLY | Idiomatic functional TypeScript; structural polymorphism |
| SOLID & Patterns | 3 | 7.5 | 2.25 | 80% | CODE REVIEW ONLY | Adapter/Strategy/DI by parameter; SRP breaches in hotspots |
| Requirements Engineering | 3 | 7.0 | 2.10 | 70% | PARTIALLY | Journeys J1–J20 as acceptance tests; several requirements inferred |
| DevOps & Deployment | 4 | 7.0 | 2.80 | 70% | PARTIALLY | Good CI and IaC; Render down; Docker not built; deploys ungated |
| Scalability & Reliability | 4 | 7.0 | 2.80 | 50% | PARTIALLY | Stateless; pool limits handled; only 10-client load tested |
| Observability | 3 | 3.5 | 1.05 | 90% | NOT IMPLEMENTED (mostly) | Audit log strong; no monitoring, alerting or error tracking |
| Documentation | 2 | 9.0 | 1.80 | 90% | VERIFIED | 15 guides, accurate except DOC-1 |
| Maintainability & Debt | 2 | 8.0 | 1.60 | 80% | VERIFIED | Small modules, strict types; a few hotspots |
| **Subtotal** | **30** | | **21.90** | | | **73.0 / 100 on the extended alone** |

## Results

| Measure | Value |
|---|---|
| Six core fundamentals | **81.1 / 100** |
| Extended fundamentals | **73.0 / 100** |
| Overall weighted score | **78.7 / 100** (7.87 / 10) |
| Evidence coverage (weight-averaged) | ≈ 78% |
| Confidence | **Medium-high**: most scores rest on executed tests and measurements; coverage, accessibility tooling, production performance and restore are unverified |
| Rating band | Good with manageable limitations (just below "strong professional") |
| Production readiness | Ready for staging and soft launch; conditionally ready for production (see 11) |
| Open P0 blockers | **None** |
| Open P1 (go-live) | DB-3 restore rehearsal, OBS-1 monitoring and alerting |

**Sensitivity.** These scores include the fixes in PR #4, which are verified on the branch but not
yet merged. Scored on `main` without them, Program Logic and Database would each drop by about 0.5,
and the overall score by about 1.2 points. The audit does not promise a future score: the roadmap's
effect must be measured again after implementation.
