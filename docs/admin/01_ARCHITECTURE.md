# 01 — Architecture

The SDMC website and its content management system are **one Next.js application** (a modular
monolith): the public website and the `/admin` area share one server, one PostgreSQL database
and one deployment. There are no microservices, no separate API server and no client-side data
fetching for content.

```
Browser ──HTTPS──▶ Next.js server (standalone Node.js)
                    │  src/proxy.ts        per-request CSP nonce · admin: noindex, no-store, sign-in redirect
                    │  src/app/**          public routes and /admin routes (React Server Components)
                    │  Server Actions      admin mutations (authenticated, validated, audited)
                    │  src/server/**       repositories · publishing engine · audit · auth · storage
                    ├──────────▶ PostgreSQL       content, revisions, activity, admin account and sessions
                    └──────────▶ object storage   uploaded images (S3-compatible; local folder in development)
                    reads ../sdmc/src/config      developer-controlled static configuration (decision D-3)
```

## 1. Layers and directories

| Directory | Responsibility | May import |
|---|---|---|
| `src/app/` | Routes only: page components, metadata, route handlers, Server Actions entry points | everything below |
| `src/modules/` | Public page features (home, services, knowledge centre …) | components, config, lib |
| `src/components/` | Shared public UI (shell, cards, `RichText`) | config, lib |
| `src/app/admin/`, `src/components/admin/` | Admin routes and admin UI (shell, editor, forms, tables); isolated CSS Modules | server, lib |
| `src/config/` | Static configuration schemas, loader, the `Content` model and its query helpers | lib |
| `src/lib/` | Framework-free helpers: env, routing, SEO, security headers, content rules (slugs, icons, article blocks) | — |
| `src/server/` | **Server-only**: database client, content repositories, publishing engine, activity log, configuration import, storage, authentication | config, lib |
| `prisma/` | Schema, migrations (with the append-only triggers), seed entry point | — |

The boundaries are enforced by ESLint (`no-restricted-imports`). `src/server/**` and `src/lib/**`
use relative imports with `.ts` extensions, so the seed, the owner-provisioning command and the
test helpers run under plain Node.js without a bundler.

## 2. Public request flow

1. `src/proxy.ts` creates a random nonce and sets the Content-Security-Policy on the request
   (Next.js applies the nonce to its own inline scripts) and on the response.
2. The route (an async Server Component) calls `getContent()` (`src/server/publishing/content.ts`),
   wrapped in React `cache()` so one request reads the database once.
3. `loadPublishedContent()` (`src/server/publishing/public-content.ts`) reads **only published
   revision snapshots**, validates each one against its snapshot schema (an invalid one is skipped
   and logged, never rendered), and merges them with the static configuration into the existing
   `Content` model via `buildContent()`.
4. The unchanged public components render it. Unknown or unpublished slugs call `notFound()` (404).

Because nothing is prerendered, a publication is visible on the next page load. There is no cache
to invalidate, so no rebuild and no `revalidatePath` is needed. The integration test
`tests/db/import.test.ts` proves that the database-built `Content` equals the static site's,
field for field, after the import. The only deliberate difference is that admin-only review notes
are left out.

## 3. Admin request flow (M3 onward)

1. `src/proxy.ts` redirects requests without a session cookie to `/admin/login`. This is only a
   convenience: it cannot prove the session is valid.
2. Every admin page, Server Action and route handler calls `requireAdmin()`
   (`src/server/auth/session.ts`), which validates the session server-side and returns the actor.
   **A hidden link is never the protection.**
3. Server Actions pass the raw form data to a repository (`src/server/content/*.ts`). The
   repository:
   - validates it with Zod;
   - checks references;
   - applies the optimistic version check;
   - writes in one transaction with one activity-log entry.
4. Publication goes through the publishing engine (`src/server/publishing/engine.ts`). See
   [05_PUBLISHING_WORKFLOW.md](05_PUBLISHING_WORKFLOW.md).

## 4. Content ownership

| Owner-editable (database) | Developer-controlled (files in `sdmc/src/config`) |
|---|---|
| Services, service categories, industries, consultants, FAQs, articles, article categories, images | Site identity, contact details, navigation, footer, branding, SEO defaults, homepage and About copy, legal pages, existing photographs |

The scope rule keeps homepage and About copy, navigation, branding and legal text out of the admin
panel. They change through the repository, with review, as before.

## 5. Hosting model

- `npm run build` produces `.next/standalone`, a self-contained Node.js server (plus the traced
  `site/src` configuration). `scripts/prepare-standalone.ts` copies the static files into it
  and removes any `.env` Next.js copied in.
- `npm start` (`scripts/serve.ts`) runs it locally. Hosts run `node server.js` in that folder or
  use the `Dockerfile`.
- Security headers and legacy redirects are fixed at build time, so a build serves exactly one
  environment. `src/instrumentation.ts` stops the server if `SDMC_ENV` differs from the build's.
- See [08_DEPLOYMENT_GUIDE.md](08_DEPLOYMENT_GUIDE.md).

## 6. Architecture decisions

| # | Decision | Why |
|---|---|---|
| A-1 | Runtime server hosting replaces the static export (D-1) | Publishing without a rebuild needs per-request database reads, server-side authentication and Server Actions. |
| A-2 | Publication = an immutable, validated snapshot. The public site reads snapshots only | A draft can never leak or overwrite the live version. Restore and audit come for free. |
| A-3 | Better Auth, used **server-side only** (`auth.api`, no catch-all HTTP endpoint) | A maintained library for password hashing and sessions, with no public sign-up or reset endpoints to harden. |
| A-4 | Structured article blocks (heading, paragraph, list) with minimal inline markup, rendered as React | No HTML from the database is ever injected, so there is no sanitiser to get wrong. |
| A-5 | Static configuration stays file-based (D-3) | Out of the admin scope. It keeps one source of truth with the original site. |
| A-6 | The build-time CSS purge is dropped | It was computed from build-time pages. Content published later (icons, lists) could need selectors it had removed. The ten original stylesheets are served separately (HTTP/2), as on staging. |
| A-7 | One Owner account, provisioned by a command. No registration, no e-mail reset | Smallest attack surface for a single-operator site. A lost password is reset with the same command. |
| A-8 | No process-level content cache | Correctness first. The data set is small (tens of rows). A cache can be added later behind `getContent()` without touching components. |
