# 06 — Version control

**Score: 6.5 / 10** · Evidence: local Git history, GitHub API (PRs, checks, branch protection).

## 5.1 Repository audit

| Item | Finding | Status |
|---|---|---|
| Status at audit start | Clean apart from `.claude/launch.json` (local port), which was preserved | VERIFIED |
| History size | 20 commits on the audited branch (incl. 2 merge commits); 0 tags | VERIFIED |
| Commit messages | 18 of 18 non-merge commits follow Conventional Commits (`feat(scope):`, `fix(…)`, `docs`, `perf`, `test`, `chore`, `ci`) with explanatory bodies | VERIFIED PASS |
| Granularity | **The initial commit adds 399 files / 60,261 lines** (the whole migrated application). Later commits are small and focused (PR #4: 8 commits, one concern each) | PARTIALLY |
| History rewriting | `main` was rewritten once with `filter-branch` and force-pushed with lease (removing a co-author trailer, at the owner's request, with a backup tag) | VERIFIED (authorised) |
| Author dates | Several commits carry author dates chosen by the owner rather than the actual authoring time | VERIFIED: dates are not reliable evidence of when work was done |
| Ignored files | `.env*` (except example), build output, `node_modules`, generated Prisma client, `.data/`, keys and certificates except the public CA (`!certs/*.crt`) | VERIFIED PASS |
| Large binaries | Largest tracked files: `package-lock.json` (352 KB), vendor CSS (160–168 KB), WebP photos (≤ 116 KB) | VERIFIED PASS |
| Secrets in history | git grep for keys and credentialed connection strings: only documentation placeholders | VERIFIED PASS (HEAD); full-history scan NOT VERIFIED |
| Lockfile | `package-lock.json` committed; CI uses `npm ci` | VERIFIED PASS |

## 5.2 Collaboration

| Practice | Evidence | Status |
|---|---|---|
| Feature branches + PRs | PR #1–#4 from `docs/…`, `audit/…` branches | VERIFIED |
| Code review | PRs merged by the owner; no reviewer approvals recorded | PARTIALLY |
| Branch protection on `main` | GitHub API: `Branch not protected` (404) | VERIFIED FAIL (VC-1) |
| CI required before merge | Not enforced (no protection); CI runs on every push and PR | PARTIALLY |
| Releases / tags | none | NOT IMPLEMENTED |
| Issue tracking | not used | NOT IMPLEMENTED |
| Contribution guide | README "Contributing" section; no `CONTRIBUTING.md` | PARTIALLY |
| Rollback | Platform rollback (Vercel/Render) plus pre-release DB dump (documented) | CODE REVIEW ONLY |

## 5.3 Hygiene

| File | Present | Note |
|---|---|---|
| README.md | yes | Accurate after PR #1 (PR #2 pending) |
| .gitignore, .env.example | yes | `.env.example` documents every variable |
| License | `UNLICENSED` (proprietary) | Appropriate for client code; the repository is private |
| SECURITY.md | no | Security report exists in `docs/admin/06` |
| Architecture, setup, testing, deployment docs | yes (`docs/admin/00-14`) | 08 references removed workflows (DOC-1) |

## 5.4 Continuous integration (`.github/workflows/ci.yml`)

| Gate | Enforced in CI? |
|---|---|
| `npm ci`, Prisma generate | yes |
| Typecheck, lint, content and asset validation | yes |
| Unit, component, database tests (real Postgres service) | yes |
| Production build for **staging and production** | yes (matrix) |
| `npm audit --omit=dev --audit-level=high` | yes (it would fail on `main` today: 3 high; fixed in PR #4) |
| e2e Edge + journeys, Firefox, WebKit | yes |
| Deployment protection | **No:** Vercel deploys `main` on push regardless of CI; Render uses `checksPass` |

The workflows genuinely gate quality (they ran and passed on PR #4 at `aa676fe`). But without branch
protection a failing PR can still be merged, and Vercel would deploy it.

## Findings

| ID | Severity | Status | Summary |
|---|---|---|---|
| VC-1 | P2 | VERIFIED | No branch protection; CI is advisory |
| VC-2 | P3 | VERIFIED | Monolithic initial commit; no release tags |
| VC-3 | P3 | VERIFIED | Vercel production deploys are not gated on CI |
| VC-4 | P4 | VERIFIED | Author dates manually set; not reliable as a timeline |
