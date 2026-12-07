# 08 — Software architecture, design and requirements

Diagrams: `diagrams/architecture.md` (context, deployment, components, two request lifecycles,
proposal) and `diagrams/er-diagram.md`.

## 7.1 Architecture: **8.5 / 10**

**Actual style: a layered monolith (Next.js App Router) with enforced module boundaries.** It is
client-server, and on Vercel it is deployed as serverless functions. It qualifies as a *modular
monolith* in the substantive sense: ESLint rules (`eslint.config.mjs` header) forbid
`components → modules/app`, `config/lib → UI`, and cross-module internals, and the scan found **0
runtime import cycles in 219 modules**. It is not Clean or Hexagonal Architecture: the business layer
imports Prisma types directly. For this size that is a reasonable trade-off, not a defect.

| Criterion | Evidence | Assessment |
|---|---|---|
| Module boundaries | ESLint boundary rules; lint passes | Strong |
| Dependency direction | `app → server → db`; `components` never import `modules` | Strong |
| Business logic separation | Rules in `src/server/content` and `publishing`; routes are thin | Strong |
| Infrastructure separation | `db/`, `storage/` drivers behind interfaces (`StorageDriver`) | Good |
| Coupling and cohesion | Content-type adapters keep the publishing engine generic (`publishing/adapters.ts`) | Good |
| Consistency | The same save/lifecycle pattern for all five content types | Strong |
| Weakness | Large UI functions (`EditorShell`, list pages); per-request SSR of every public page | Manageable |

## 7.2 OOP and functional design: **8.0 / 10**

Hybrid, mostly functional, which is idiomatic for React and TypeScript. Pure transformation
functions (`serviceDraftFromRow`, `interpolate`, schema parsing); higher-order composition (adapter
objects and driver factories). Immutability: revisions are never updated, and React state is
replaced, not mutated. Encapsulation by module exports rather than classes. Inheritance is absent and
not needed. Polymorphism through structural interfaces: `StorageDriver` (`fs` | `s3`) and the
`PublishAdapter` per content type.

## 7.3 SOLID and patterns: **7.5 / 10**

| Principle | Evidence | Assessment |
|---|---|---|
| SRP | Most modules are focused; `checkRules` (complexity 56) and `EditorShell` (38) are not | Partial |
| OCP | A new content type means a new adapter, without changing the engine (`adapters.ts`) | Good |
| LSP | `fsDriver` and `s3Driver` are interchangeable (same tests drive both through the interface) | Good |
| ISP | Small interfaces (`StorageDriver`: put/get/delete); `Pick<S3Client,'send'>` for the client | Good |
| DIP | Business functions receive `database: Db` and `store: StorageDriver` as parameters, which makes the db tests possible; `db()` and `storage()` resolve defaults at the edge | Good |

| Pattern | Where | Solves a real problem? |
|---|---|---|
| Adapter / Strategy | `publishing/adapters.ts`, `storage/driver.ts` | Yes: five content types, two storage backends |
| Service layer | `src/server/content/*` | Yes: one place for validation and persistence |
| Repository (static config) | `src/config/repositories.ts` | Yes: typed access to the JSON site config |
| Facade | `loadPublishedContent` | Yes: one call assembles the whole public view |
| Middleware | `src/proxy.ts` | Yes: CSP nonce and admin headers per request |
| Dependency injection (by parameter) | content and engine functions | Yes: testability |
| Optimistic locking | `version` columns | Yes: two-tab edits |

No over-engineering found: no DI container, no event bus, no unnecessary class hierarchies.

## 7.5 Requirements engineering: **7.0 / 10**

| Source | Content | Status |
|---|---|---|
| `PRODUCT.md` | Platform, users, success, constraints. Several facts marked *inferred, not confirmed* (e.g. Owner profile, WCAG 2.2 AA target) | Partially confirmed |
| `docs/admin/00_BASELINE_AUDIT.md`, `03_CONTENT_DEPENDENCY_MATRIX.md` | What the static site did; which content is editable | Documented |
| `tests/e2e/journeys.spec.ts` | 20 acceptance journeys J1–J20 (traceable IDs) | Verified (pass) |

| Requirement | State |
|---|---|
| Owner edits services, industries, consultants, articles, FAQs, media | Implemented, verified (journeys) |
| Draft, preview, publish, history, restore | Implemented, verified |
| Public site parity with the static site (design, URLs, SEO) | Implemented, verified (parity tests) |
| Consultation / contact submission | **Not implemented** (deliberately inert until a backend is approved) |
| Two-factor sign-in | Not implemented (recommended) |
| Accessibility target WCAG 2.2 AA | Inferred target; not verified by tooling |
| Inferred requirements | Marked as such in `PRODUCT.md`; not presented here as client-confirmed |

## 7.10 Maintainability: **8.0 / 10**

Strengths: strict types, boundaries, small modules, consistent patterns, extensive docs, tests that
make refactoring safe. Risks: the complexity hotspots, the legacy vendor CSS (Bootstrap + template
CSS) that has to stay for visual parity, and the monolithic initial commit, which makes `git blame`
useless for the original code.
