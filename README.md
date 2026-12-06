<div align="center">

<img src="public/brand/sdmc-logo.png" alt="S&D Management Consultants" width="120" />

# SDMC Website & CMS

**The website and content management system of S&D Management Consultants**<br />
A tax, accounting and business advisory practice in Colombo, Sri Lanka.

[![CI](https://github.com/vranasinghe/SDMC-Next.Js-app/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/vranasinghe/SDMC-Next.Js-app/actions/workflows/ci.yml)
![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16%2B-4169E1?logo=postgresql&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-24-5FA04E?logo=nodedotjs&logoColor=white)
![License](https://img.shields.io/badge/license-proprietary-lightgrey)

</div>

---

## Overview

This repository contains the practice's public website and a private admin panel, in one Next.js
application. It replaced the original static website and keeps its design, content and URLs.

| Part | What it does |
|---|---|
| **Public website** | Home, about, services, industries, Knowledge Centre, consultation, contact and legal pages, rendered on the server from published content |
| **Admin panel** (`/admin`) | A private CMS where the Owner edits services, industries, consultants, articles, FAQs and images, with drafts, preview, publishing and revision history |

Published changes appear on the live site immediately, with no rebuild or redeploy.

## Table of contents

- [Tech stack](#tech-stack)
- [Features](#features)
- [Quick start](#quick-start)
- [Environment variables](#environment-variables)
- [Scripts](#scripts)
- [Project structure](#project-structure)
- [Testing and quality](#testing-and-quality)
- [Deployment](#deployment)
- [Security](#security)
- [Documentation](#documentation)
- [Contributing](#contributing)
- [License](#license)

## Tech stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router, Turbopack), React 19, TypeScript (strict) |
| Database | PostgreSQL 16+ through Prisma 7 and node-postgres; Supabase in hosted environments |
| Authentication | Better Auth (e-mail and password, single Owner account) |
| Validation | Zod for site configuration and every admin input |
| Media | sharp for image processing; local disk or any S3-compatible bucket (Supabase Storage, R2, AWS S3) |
| Testing | Vitest (unit, component, database), Playwright (end-to-end in Edge, Firefox and WebKit) |
| Delivery | GitHub Actions CI; Vercel, Render, a Node.js host or Docker |

## Features

### Public website
- Service categories and service pages, industries, Knowledge Centre with articles, consultation,
  contact, privacy policy, terms and a custom 404 page.
- Site identity (brand, contact details, navigation, SEO defaults) comes from validated JSON in
  `site/src/config`.
- Server-first rendering. Only the interactive pieces are client components: navigation, filters,
  FAQ accordion, form validation, scroll reveal and a branded page-change loading screen.
- SEO: per-page metadata, canonical URLs, Open Graph and Twitter cards, JSON-LD
  (`ProfessionalService`, `BreadcrumbList`, `Service`), `robots.txt` and `sitemap.xml`. Legacy
  `.html` addresses redirect permanently.
- The consultation form transmits nothing; no submission endpoint is configured.

### Admin panel
- Owner sign-in with rate limiting and an audit trail of attempts.
- Dashboard and editors for services, categories, industries, consultants, articles and FAQs.
- Media library with uploads and an image picker.
- Draft → preview → publish workflow, unpublish, revision history with restore, and an activity log.
- My Account: change password and sign out other sessions.

## Quick start

**Prerequisites:** Node.js 24 (see `.nvmrc`), plus either the PostgreSQL 16+ binaries on `PATH` or
Docker.

```powershell
git clone https://github.com/vranasinghe/SDMC-Next.Js-app.git
cd SDMC-Next.Js-app
npm ci                               # installs dependencies and generates the Prisma client
Copy-Item .env.example .env          # macOS/Linux: cp .env.example .env
npm run db:local -- init             # private PostgreSQL on 127.0.0.1:55432; writes the URLs to .env
npm run db:migrate                   # apply migrations
npm run db:seed                      # import the website content (safe to repeat)
npm run admin:create-owner           # create the Owner account (prompts for the password)
npm run dev                          # http://localhost:3000, admin at /admin
```

Before signing in, set `BETTER_AUTH_SECRET` in `.env` to a long random value:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

- **Docker instead of local PostgreSQL:** set `POSTGRES_PASSWORD` in `.env`, then
  `docker compose up -d db` (port 55433).
- **After a restart:** `npm run db:local -- start`.
- **Supabase as the database:** see the [Supabase setup guide](docs/admin/11_SUPABASE_SETUP.md).
  Connections verify TLS against the CA in `certs/`; `npm run db:check` confirms connectivity
  and the schema.

## Environment variables

Every variable is documented in [`.env.example`](.env.example). `.env` is git-ignored: never commit
real values. In hosted environments, set them in the platform's settings.

| Variable | Required | Purpose |
|---|---|---|
| `SDMC_ENV` | no (`staging`) | `staging`: noindex and drafts of legal pages visible. `production`: indexable, sitemap. Fixed at build time |
| `DATABASE_URL` | **yes** | PostgreSQL connection used by the site and the admin |
| `DIRECT_URL` | with a transaction pooler | Connection used by Prisma migrations (defaults to `DATABASE_URL`) |
| `TEST_DATABASE_URL` | for database and e2e tests | A separate database whose name ends in `_test` |
| `DATABASE_POOL_MAX` | no (`10`) | Connections per server process |
| `BETTER_AUTH_SECRET` | **yes** | Signs session cookies; 32+ random characters, unique per environment |
| `BETTER_AUTH_URL` | **yes** | Public origin of the site, e.g. `https://www.example.com` |
| `SDMC_CLIENT_IP_HEADER` | recommended | Header with the real client IP behind a proxy, for sign-in rate limiting |
| `MEDIA_STORAGE` | in production | `fs` (default, `.data/media`) or `s3` |
| `MEDIA_S3_BUCKET`, `MEDIA_S3_REGION`, `MEDIA_S3_ENDPOINT` | with `s3` | S3-compatible bucket; credentials from `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` |
| `MEDIA_STORAGE_DIR` | with `fs` in production | Absolute path on a persistent volume |

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build (`.next/standalone`) and server |
| `npm run typecheck` / `npm run lint` | Strict TypeScript; ESLint with zero warnings and module-boundary rules |
| `npm test` | Vitest unit and component tests |
| `npm run test:db` | Database tests against `TEST_DATABASE_URL` |
| `npm run test:e2e` / `npm run test:e2e:all` | Playwright in Edge plus admin journeys / every browser |
| `npm run check` | Full local gate: types, lint, content, assets, tests and build |
| `npm run db:local -- init\|start\|stop\|status` | Manage the private local PostgreSQL cluster |
| `npm run db:migrate` / `npm run db:seed` / `npm run db:check` | Apply migrations / import content / verify the database |
| `npm run admin:create-owner` | Create the Owner, or `-- --reset-password` to reset it |
| `npm run verify:staging -- <url>` | Acceptance checks against a deployed site |

## Project structure

```text
src/
├── app/          Routes: public pages, /admin, /preview, /media, robots.txt, sitemap.xml
├── modules/      Feature modules (home, services, industries, knowledge-centre, …)
├── components/   Shared UI: layout, navigation, sections, SEO, admin shell and editors
├── config/       Zod schemas, configuration loader, page metadata
├── server/       Database access, authentication, publishing, media storage
├── lib/          Environment, routing, SEO and security headers
├── hooks/        Client hooks
└── proxy.ts      Per-request nonce Content Security Policy
site/             Site identity and page metadata, stylesheets and fonts
prisma/           Schema, migrations and seed
scripts/          Asset sync, validation, local database, owner creation, standalone preparation
tests/            unit · component · integration · db · e2e · visual
docs/admin/       Architecture, database, security, testing, deployment and user guides
```

Architecture principles:
- **Server-first:** pages render on the server; client JavaScript is limited to interactive parts.
- **Snapshot publishing:** editors change drafts; publishing stores a validated revision snapshot,
  which is the only thing the public site reads.
- **Enforced boundaries:** ESLint keeps `config/` and `lib/` free of UI, and shared `components/`
  never import feature modules or routes.

## Testing and quality

Every push and pull request runs the [CI workflow](.github/workflows/ci.yml) against
PostgreSQL, for both `staging` and `production` builds:

1. Type check, lint, content and asset validation
2. Unit, component and database tests
3. Production build and `npm audit` of runtime dependencies
4. Playwright end-to-end tests in Edge, Firefox and WebKit

Run the same gate locally with `npm run check`. Results and coverage are recorded in
[07 Test results](docs/admin/07_TEST_RESULTS.md).

## Deployment

The application runs on any platform with Node.js 24 and PostgreSQL 16+. Uploaded images must go to
persistent storage (an S3-compatible bucket) wherever the file system is temporary.

| Target | Configuration | Guide |
|---|---|---|
| **Vercel** | `vercel.json` (Tokyo region, next to the Supabase project) | [13 Vercel deployment](docs/admin/13_VERCEL_DEPLOYMENT.md) |
| **Render** | `render.yaml` Blueprint | [12 Render deployment](docs/admin/12_RENDER_DEPLOYMENT.md) |
| **Node.js host / Docker** | `Dockerfile`, standalone build | [08 Deployment guide](docs/admin/08_DEPLOYMENT_GUIDE.md) |
| **Database** | Supabase PostgreSQL with verified TLS | [11 Supabase setup](docs/admin/11_SUPABASE_SETUP.md) |

Release essentials:
- Run `npm run db:migrate` against the target database **before** deploying a release that adds a
  migration.
- One build serves one environment: the server refuses to start if `SDMC_ENV` differs from the
  build's.
- First deployment only: `npm run db:seed` and `npm run admin:create-owner`, once.

```powershell
$env:SDMC_ENV = "production"
npm run build
npm run db:migrate
node .next/standalone/server.js
```

## Security

- Per-request nonce Content Security Policy, HSTS, `X-Content-Type-Options`, `Referrer-Policy`,
  `Permissions-Policy` and `X-Frame-Options`.
- Admin routes require a session; sign-in attempts are rate limited and recorded.
- Database tables are closed to Supabase's public API (row-level security, server-only access).
- Secrets come from the environment only; builds and images contain no `.env`.

Details are in the [Security report](docs/admin/06_SECURITY_REPORT.md). Please report
vulnerabilities privately to the repository owner rather than in a public issue.

## Documentation

| Document | Contents |
|---|---|
| [01 Architecture](docs/admin/01_ARCHITECTURE.md) · [02 Database design](docs/admin/02_DATABASE_DESIGN.md) | System design and data model |
| [04 Admin UI design](docs/admin/04_ADMIN_UI_DESIGN.md) · [05 Publishing workflow](docs/admin/05_PUBLISHING_WORKFLOW.md) | Admin panel and publishing |
| [06 Security report](docs/admin/06_SECURITY_REPORT.md) · [07 Test results](docs/admin/07_TEST_RESULTS.md) | Controls and evidence |
| [08 Deployment guide](docs/admin/08_DEPLOYMENT_GUIDE.md) · [09 Client user guide](docs/admin/09_CLIENT_USER_GUIDE.md) | Operation and day-to-day use |
| [10 Final completion report](docs/admin/10_FINAL_COMPLETION_REPORT.md) | Outcome and open decisions |
| [11 Supabase](docs/admin/11_SUPABASE_SETUP.md) · [12 Render](docs/admin/12_RENDER_DEPLOYMENT.md) · [13 Vercel](docs/admin/13_VERCEL_DEPLOYMENT.md) | Hosting setup |

## Contributing

1. Create a branch from `main`.
2. Make the change, with tests where behaviour changes.
3. Run `npm run check` locally.
4. Open a pull request; CI must pass before merging.

Database changes go through Prisma migrations (`npm run db:migrate:dev`). Never edit an applied
migration.

## License

Proprietary. All rights reserved by S&D Management Consultants; not licensed for reuse
(`UNLICENSED` in `package.json`). The visual design derives from a commercially licensed template.
