# SDMC Website — Next.js Application

The website and content management system of **S&D Management Consultants**, a tax, accounting and business advisory practice in Colombo, Sri Lanka. It is built on **Next.js** and was migrated from the practice's original static website, keeping its design, content and behaviour.

The application has two parts:

- **Public website:** home, about, services, industries, Knowledge Centre, consultation, contact and legal pages.
- **Admin panel (`/admin`):** a private CMS for the Owner to edit services, industries, consultants, Knowledge Centre articles, FAQs and images, with drafts, preview, publishing and revision history.

| | |
|---|---|
| **Framework** | Next.js 16 (App Router, Turbopack) · React 19 · TypeScript 6 (strict) |
| **Database** | PostgreSQL 16+ through Prisma 7 |
| **Authentication** | Better Auth (e-mail and password, Owner account) |
| **Validation** | Zod for site configuration and admin input |
| **Media** | sharp for image processing; local disk or an S3-compatible bucket |
| **Testing** | Vitest (unit, component, database) · Playwright (end-to-end) |
| **Runtime** | Node.js 24 (standalone server or Docker image) |

> **Status:** not yet deployed. Hosting and the remaining client decisions are listed in [`docs/admin/10_FINAL_COMPLETION_REPORT.md`](docs/admin/10_FINAL_COMPLETION_REPORT.md) §6.

---

## Contents

- [Features](#features)
- [Requirements](#requirements)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Scripts](#scripts)
- [Admin panel](#admin-panel)
- [Architecture](#architecture)
- [Security](#security)
- [Production build and deployment](#production-build-and-deployment)
- [Documentation](#documentation)
- [License](#license)

## Features

**Public website**

- Home, about, services (categories and individual service pages), industries, Knowledge Centre with articles, consultation, contact, privacy policy, terms and a custom 404.
- Published content is read from PostgreSQL on each request, so a publication appears without a rebuild. Site identity (brand, contact details, navigation, SEO defaults) comes from the validated JSON files in `site/src/config`.
- Interactive pieces as small React client components: mobile navigation and dropdowns, sticky header, back-to-top, FAQ accordion, services and Knowledge Centre filters, consultation form validation and scroll reveal.
- SEO: per-page title and description, canonical URL, Open Graph and Twitter metadata, JSON-LD (`ProfessionalService`, `BreadcrumbList`, `Service`), `robots.txt` and `sitemap.xml`. Legacy `.html` addresses redirect permanently to the extensionless routes.
- The consultation form **transmits nothing**: no submission endpoint is configured.

**Admin panel**

- Owner sign-in with rate limiting and recorded attempts.
- Dashboard, and editors for services and categories, industries, consultants, Knowledge Centre articles and categories, and FAQs.
- Media library with uploads and an image picker.
- Draft, preview (`/preview/...`), publish and unpublish, revision history with restore, and an activity log.
- My Account: password change and session control.

## Requirements

| Requirement | Purpose |
|---|---|
| **Node.js 24** (see `.nvmrc`) | runtime and scripts. The `.ts` scripts run natively on Node |
| **PostgreSQL 16+** binaries on `PATH`, or **Docker** | the content database (`npm run db:local` or `docker compose`) |
| *For end-to-end tests:* Microsoft Edge and OpenSSL | the `edge` and `journeys` Playwright projects |

## Getting started

```sh
git clone https://github.com/vranasinghe/SDMC-Next.Js-app.git
cd SDMC-Next.Js-app
npm ci                               # also generates the Prisma client
cp .env.example .env                 # PowerShell: Copy-Item .env.example .env
npm run db:local -- init             # private PostgreSQL on 127.0.0.1:55432; writes both URLs to .env
# or with Docker: set POSTGRES_PASSWORD in .env, then  docker compose up -d db  (port 55433)
npm run db:migrate                   # apply database migrations
npm run db:seed                      # import the website content (idempotent)
npm run admin:create-owner           # create the Owner account (asks for name, e-mail, password)
npm run dev                          # http://localhost:3000, admin at http://localhost:3000/admin
```

Set `BETTER_AUTH_SECRET` in `.env` to a long random value before signing in (see below). After a restart of the computer, start the local database again with `npm run db:local -- start`. On Windows PowerShell, use `npm.cmd` if the execution policy blocks `npm`.

### Supabase Database

Supabase can host this application's PostgreSQL database while Prisma, Better Auth and the CMS keep their existing roles. Set the server-only `DATABASE_URL` for runtime queries and optional `DIRECT_URL` for migrations. Follow [the Supabase setup guide](docs/admin/11_SUPABASE_SETUP.md) for connection modes, database access restrictions, existing-content migration and local test isolation. Connections verify TLS against Supabase's root CA in `certs/supabase-prod-ca-2021.crt`, and the two URLs use different TLS parameters (the guide explains why). Run `npm run db:check` to verify connectivity and the installed schema. Changing connection strings alone does not transfer existing content or uploaded files.

## Environment variables

`.env.example` documents every variable with placeholder values. `.env` is git-ignored; never commit real values. In production, set them as environment variables on the host.

| Variable | Required | Purpose |
|---|---|---|
| `SDMC_ENV` | no (default `staging`) | `staging`: `noindex`, crawling disallowed, draft legal pages visible. `production`: indexable, sitemap, drafts removed |
| `SDMC_FIXTURES` | no | `1` adds test fixture articles (refused in production) |
| `DATABASE_URL` | yes | PostgreSQL connection for the site and the admin |
| `DIRECT_URL` | with a transaction pooler | Direct/session connection for Prisma CLI migrations; defaults to `DATABASE_URL` |
| `TEST_DATABASE_URL` | for `test:db` and e2e | a separate database whose name ends in `_test`; tests empty and re-seed it |
| `DATABASE_POOL_MAX` | no | connections per server process (default 10) |
| `POSTGRES_PASSWORD` | Docker only | password of the compose PostgreSQL container |
| `BETTER_AUTH_SECRET` | yes | signs admin session cookies; at least 32 random characters, different per environment |
| `BETTER_AUTH_URL` | yes | public origin of the site, e.g. `http://localhost:3000` |
| `SDMC_CLIENT_IP_HEADER` | no | header carrying the real client IP behind a proxy, for sign-in rate limiting |
| `MEDIA_STORAGE`, `MEDIA_STORAGE_DIR` | no locally, yes in production | `fs` (default `.data/media`) or `s3` |
| `MEDIA_S3_BUCKET`, `MEDIA_S3_REGION`, `MEDIA_S3_ENDPOINT` | with `s3` | S3-compatible bucket; credentials come from the standard AWS variables or the host's role |

Generate a secret with:

```sh
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

## Scripts

| Script | Description |
|---|---|
| `dev` | development server (syncs `public/assets` first) |
| `build` | production build into `.next/standalone` |
| `start` | serves the standalone build |
| `typecheck` / `lint` | strict TypeScript; ESLint with zero warnings and module-boundary rules |
| `test` (`test:unit`, `test:component`) | Vitest unit and component tests |
| `test:db` | database tests against `TEST_DATABASE_URL` |
| `test:e2e` / `test:e2e:all` | Playwright: Edge and the admin journeys, or every browser project |
| `validate:content` / `validate:assets` | site configuration rules; served assets mirror their source |
| `check` | the full gate: typecheck, lint, content, assets, unit, component and database tests, build |
| `db:local -- init\|start\|stop\|status` | private local PostgreSQL cluster in `.data/postgres` |
| `db:migrate` / `db:migrate:dev` / `db:seed` | apply migrations / create a migration / import content |
| `db:check` | read-only database connectivity and SDMC schema check |
| `admin:create-owner` | creates the Owner account |
| `verify:staging -- <url>` | acceptance checks against a deployed staging site |

## Admin panel

- Sign in at **`/admin/login`** with the Owner account created by `npm run admin:create-owner`.
- Passwords can only be reset on the server, by whoever manages the hosting.
- Day-to-day use is described in [`docs/admin/09_CLIENT_USER_GUIDE.md`](docs/admin/09_CLIENT_USER_GUIDE.md).

## Architecture

```text
src/
  app/          routes: public pages, /admin (login and panel), /preview, /media, robots, sitemap
  modules/      public feature modules: home, services, about, industries, knowledge-centre, ...
  components/   shared UI: layout, navigation, sections, seo, admin shell and editors
  config/       Zod schemas, configuration loader, page metadata, assets
  server/       database access, authentication, publishing, media storage
  lib/          environment, routing, SEO, security headers
  hooks/        client hooks
site/           site identity and page metadata (src/config, src/pages), stylesheets and fonts
prisma/         schema, migrations and seed
scripts/        asset sync, validation, local database, owner creation, standalone preparation
tests/          unit · component · integration · db · e2e · visual
docs/admin/     architecture, database design, security, testing, deployment and user guides
```

- **Server-first rendering:** pages render on the server; only interactive pieces ship as client components.
- **Publishing model:** editors work on drafts; publishing stores a revision snapshot that the public site reads.
- **Enforced boundaries:** ESLint keeps `config/` and `lib/` UI-free, and shared `components/` never import feature `modules/` or routes.

## Security

- Content Security Policy and security headers (HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options`).
- Admin routes require a session; sign-in attempts are rate limited and recorded.
- Secrets are read from the environment only; the Docker image and the standalone build contain no `.env`.
- Details: [`docs/admin/06_SECURITY_REPORT.md`](docs/admin/06_SECURITY_REPORT.md).

## Production build and deployment

```sh
SDMC_ENV=production npm run build    # .next/standalone
npm run db:migrate                   # against the production DATABASE_URL, before starting
npm start
```

Or with Docker, from the repository root:

```sh
docker build --build-arg SDMC_ENV=production -t sdmc-web .
docker build --target tools -t sdmc-tools .
docker run --rm --env-file production.env sdmc-tools npm run db:migrate
docker run -d -p 3000:3000 --env-file production.env sdmc-web
```

The production host needs Node.js 24 (or Docker), PostgreSQL 16+, persistent media storage and the environment variables above. On first deployment, run `npm run db:seed` and `npm run admin:create-owner` once. Full steps: [`docs/admin/08_DEPLOYMENT_GUIDE.md`](docs/admin/08_DEPLOYMENT_GUIDE.md).

## Documentation

| Document | Contents |
|---|---|
| [01 Architecture](docs/admin/01_ARCHITECTURE.md) · [02 Database design](docs/admin/02_DATABASE_DESIGN.md) | system and data model |
| [05 Publishing workflow](docs/admin/05_PUBLISHING_WORKFLOW.md) | drafts, preview, publishing, revisions |
| [06 Security report](docs/admin/06_SECURITY_REPORT.md) · [07 Test results](docs/admin/07_TEST_RESULTS.md) | controls and evidence |
| [08 Deployment guide](docs/admin/08_DEPLOYMENT_GUIDE.md) · [09 Client user guide](docs/admin/09_CLIENT_USER_GUIDE.md) | operation |
| [10 Final completion report](docs/admin/10_FINAL_COMPLETION_REPORT.md) | outcome and open items |

## License

Proprietary and not licensed for reuse (`UNLICENSED` in `package.json`). The visual design derives from a commercially licensed template.
