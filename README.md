<div align="center">

<img src="public/brand/sdmc-logo.png" alt="S&D Management Consultants logo" width="132" />

# SDMC Website & CMS

### Expert Guidance. Stronger Businesses.

The official website and content management system of **S&D Management Consultants**,<br />
a tax, accounting and business advisory practice in Colombo, Sri Lanka.

[![CI](https://github.com/vranasinghe/SDMC-Next.Js-app/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/vranasinghe/SDMC-Next.Js-app/actions/workflows/ci.yml)
[![Deployed on Vercel](https://img.shields.io/badge/deployed%20on-Vercel-000000?logo=vercel&logoColor=white)](https://sdmc-next-js-app.vercel.app)
![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Supabase-4169E1?logo=postgresql&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-24-5FA04E?logo=nodedotjs&logoColor=white)
![License](https://img.shields.io/badge/license-proprietary-lightgrey)

[**Live site**](https://sdmc-next-js-app.vercel.app) ·
[**Documentation**](docs/admin) ·
[**Quick start**](#-quick-start) ·
[**Deployment**](#-deployment)

<br />

<img src="docs/images/home-desktop.jpg" alt="SDMC website home page" width="880" />

</div>

<br />

## 📌 Overview

One Next.js application serves both the practice's **public website** and a private **admin
panel**. It replaced the original static site and keeps its design, content and URLs, and the
Owner now publishes changes without a developer, a rebuild or a redeploy.

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>🌐 Public website</h3>
      Services, industries, Knowledge Centre, consultation, contact and legal pages, rendered on
      the server from published content and tuned for search engines.
    </td>
    <td width="50%" valign="top">
      <h3>🛠️ Admin panel (<code>/admin</code>)</h3>
      A private CMS for services, industries, consultants, articles, FAQs and images, with
      drafts, preview, publishing, revision history and an activity log.
    </td>
  </tr>
</table>

> [!NOTE]
> The live deployment runs in **staging mode** (`noindex`, crawling disallowed) until the
> practice's own domain is connected.

## 📑 Table of contents

- [Screenshots](#-screenshots)
- [Highlights](#-highlights)
- [Tech stack](#-tech-stack)
- [Architecture](#-architecture)
- [Quick start](#-quick-start)
- [Configuration](#-configuration)
- [Scripts](#-scripts)
- [Testing and quality](#-testing-and-quality)
- [Deployment](#-deployment)
- [Security](#-security)
- [Documentation](#-documentation)
- [Contributing](#-contributing)
- [License](#-license)

## 🖼️ Screenshots

<table>
  <tr>
    <td width="66%" align="center"><img src="docs/images/services-desktop.jpg" alt="Services page with category filters" /><br /><sub><b>Services</b>: categories with client-side filters</sub></td>
    <td width="34%" align="center" rowspan="2"><img src="docs/images/home-mobile.jpg" alt="Home page on a phone" width="240" /><br /><sub><b>Mobile</b>: responsive layout and navigation</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/images/admin-login.jpg" alt="Admin panel sign-in" /><br /><sub><b>Admin panel</b>: Owner sign-in with rate limiting</sub></td>
  </tr>
</table>

## ✨ Highlights

| | |
|---|---|
| ⚡ **Instant publishing** | Published content is read from PostgreSQL on each request. No rebuild, no redeploy |
| 📝 **Editorial workflow** | Drafts, private preview, publish and unpublish, revision history with one-click restore |
| 🖼️ **Media library** | Uploads processed with sharp and stored privately in an S3-compatible bucket |
| 🔍 **SEO built in** | Canonical URLs, Open Graph, JSON-LD (`ProfessionalService`, `BreadcrumbList`, `Service`), sitemap, legacy `.html` redirects |
| 🔐 **Secure by default** | Nonce-based CSP, strict headers, rate-limited sign-in, verified database TLS, server-only data access |
| ♿ **Accessible and responsive** | Server-first pages, keyboard-friendly navigation, live-region status messages, reduced-motion support |
| ✅ **Tested end to end** | Unit, component, database and Playwright tests in Edge, Firefox and WebKit on every push |

## 🧰 Tech stack

| Layer | Technology |
|---|---|
| **Framework** | [Next.js 16](https://nextjs.org) (App Router, Turbopack), React 19, TypeScript (strict) |
| **Data** | PostgreSQL 16+ with [Prisma 7](https://www.prisma.io) and node-postgres, hosted on [Supabase](https://supabase.com) |
| **Auth** | [Better Auth](https://www.better-auth.com): e-mail and password, single Owner account |
| **Validation** | [Zod](https://zod.dev) for site configuration and every admin input |
| **Media** | sharp; local disk or any S3-compatible storage (Supabase Storage, Cloudflare R2, AWS S3) |
| **Testing** | Vitest and Playwright |
| **Delivery** | GitHub Actions, Vercel (live), Render Blueprint, Docker |

## 🏗️ Architecture

```mermaid
flowchart LR
    V([Visitor]) --> PUB
    O([Owner]) --> ADM

    subgraph APP["Next.js application"]
        PX["proxy.ts<br/>nonce CSP · security headers"]
        PUB["Public pages<br/>server-rendered"]
        ADM["Admin panel<br/>/admin"]
        SRV["Server layer<br/>auth · publishing · media"]
        PX -.-> PUB
        PX -.-> ADM
        PUB --> SRV
        ADM --> SRV
    end

    SRV -->|Prisma, verified TLS| DB[("PostgreSQL<br/>Supabase")]
    SRV -->|S3 API| S3[("Media bucket<br/>Supabase Storage")]
    CFG["site/src/config<br/>validated JSON"] --> PUB
```

**Publishing model.** Editors only change drafts. Publishing validates the draft and stores an
immutable revision snapshot, and the public site reads nothing else:

```mermaid
sequenceDiagram
    actor Owner
    participant Admin as Admin panel
    participant DB as PostgreSQL
    participant Site as Public site
    Owner->>Admin: Edit draft
    Admin->>DB: Save draft
    Owner->>Admin: Preview, then Publish
    Admin->>DB: Validate and store revision snapshot
    Site->>DB: Read published snapshot on each request
    Note over Site: Live immediately, no rebuild
```

<details>
<summary><b>Project structure</b></summary>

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

ESLint enforces the boundaries: `config/` and `lib/` stay free of UI, and shared `components/`
never import feature modules or routes.

</details>

## 🚀 Quick start

**Prerequisites:** Node.js 24 (see `.nvmrc`) and either the PostgreSQL 16+ binaries on `PATH` or
Docker.

```powershell
git clone https://github.com/vranasinghe/SDMC-Next.Js-app.git
cd SDMC-Next.Js-app
npm ci                               # dependencies and Prisma client
Copy-Item .env.example .env          # macOS/Linux: cp .env.example .env
npm run db:local -- init             # private PostgreSQL on 127.0.0.1:55432, writes the URLs to .env
npm run db:migrate                   # apply migrations
npm run db:seed                      # import the website content (safe to repeat)
npm run admin:create-owner           # create the Owner account (password is prompted, never echoed)
npm run dev                          # http://localhost:3000 · admin at /admin
```

> [!IMPORTANT]
> Set `BETTER_AUTH_SECRET` in `.env` to a long random value before signing in:
> ```powershell
> node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
> ```

<details>
<summary><b>Alternatives: Docker or Supabase</b></summary>

- **Docker:** set `POSTGRES_PASSWORD` in `.env`, then run `docker compose up -d db` (port 55433).
- **Supabase:** follow the [Supabase setup guide](docs/admin/11_SUPABASE_SETUP.md). Connections
  verify TLS against the CA in `certs/`; `npm run db:check` confirms connectivity and the schema.
- **After a restart:** `npm run db:local -- start`.

</details>

## ⚙️ Configuration

Every variable is documented in [`.env.example`](.env.example). `.env` is git-ignored. In hosted
environments, set variables in the platform's settings.

| Variable | Required | Purpose |
|---|:---:|---|
| `DATABASE_URL` | ✅ | PostgreSQL connection for the site and the admin |
| `BETTER_AUTH_SECRET` | ✅ | Signs session cookies; 32+ random characters, unique per environment |
| `BETTER_AUTH_URL` | ✅ | Public origin of the site |
| `SDMC_ENV` | | `staging` (default, noindex) or `production`. Fixed at build time |
| `MEDIA_STORAGE` | prod | `fs` (default, `.data/media`) or `s3` |
| `SDMC_CLIENT_IP_HEADER` | | Real client IP header behind a proxy (e.g. `x-real-ip` on Vercel) |

<details>
<summary><b>All variables</b></summary>

| Variable | When | Purpose |
|---|---|---|
| `DIRECT_URL` | with a transaction pooler | Connection used by Prisma migrations (defaults to `DATABASE_URL`) |
| `TEST_DATABASE_URL` | database and e2e tests | Separate database whose name ends in `_test` |
| `DATABASE_POOL_MAX` | optional (`10`) | Connections per server process; use `3` on serverless hosts |
| `MEDIA_S3_BUCKET`, `MEDIA_S3_REGION`, `MEDIA_S3_ENDPOINT` | with `s3` | S3-compatible bucket |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | with `s3` | Storage credentials, or the host's role |
| `MEDIA_STORAGE_DIR` | with `fs` in production | Absolute path on a persistent volume |
| `SDMC_FIXTURES` | tests only | `1` adds fixture articles (refused in production) |
| `POSTGRES_PASSWORD` | Docker only | Password of the compose database |

</details>

## 📜 Scripts

| Command | Description |
|---|---|
| `npm run dev` | Development server |
| `npm run build` · `npm start` | Production build (`.next/standalone`) and server |
| `npm run check` | **Full local gate:** types, lint, content, assets, tests and build |
| `npm run typecheck` · `npm run lint` | Strict TypeScript · ESLint with zero warnings |
| `npm test` · `npm run test:db` | Unit and component tests · database tests |
| `npm run test:e2e` · `npm run test:e2e:all` | Playwright in Edge with admin journeys · every browser |
| `npm run db:migrate` · `npm run db:seed` · `npm run db:check` | Migrations · content import · database check |
| `npm run db:local -- init\|start\|stop\|status` | Private local PostgreSQL cluster |
| `npm run admin:create-owner` | Create the Owner (`-- --reset-password` to reset it) |
| `npm run verify:staging -- <url>` | Acceptance checks against a deployed site |

## ✅ Testing and quality

Every push and pull request runs the [CI workflow](.github/workflows/ci.yml) against a real
PostgreSQL service, for both `staging` and `production` builds:

| Stage | Checks |
|---|---|
| **Static** | TypeScript (strict), ESLint (zero warnings, module boundaries), content and asset validation |
| **Tests** | Vitest unit, component and database suites |
| **Build** | Production build and `npm audit` of runtime dependencies |
| **End to end** | Playwright in Microsoft Edge, Firefox and WebKit |

Run the same gate locally with `npm run check`. Evidence is recorded in
[07 Test results](docs/admin/07_TEST_RESULTS.md).

## ☁️ Deployment

| Target | Status | Configuration | Guide |
|---|:---:|---|---|
| **Vercel** | 🟢 Live | `vercel.json` (Tokyo, next to the database) | [13 Vercel](docs/admin/13_VERCEL_DEPLOYMENT.md) |
| **Render** | Ready | `render.yaml` Blueprint | [12 Render](docs/admin/12_RENDER_DEPLOYMENT.md) |
| **Node.js / Docker** | Ready | `Dockerfile`, standalone build | [08 Deployment guide](docs/admin/08_DEPLOYMENT_GUIDE.md) |
| **Database** | 🟢 Live | Supabase PostgreSQL with verified TLS | [11 Supabase](docs/admin/11_SUPABASE_SETUP.md) |

> [!WARNING]
> Run `npm run db:migrate` against the target database **before** deploying a release that adds a
> migration. One build serves one environment: the server refuses to start if `SDMC_ENV` differs
> from the build's.

```powershell
$env:SDMC_ENV = "production"
npm run build
npm run db:migrate
node .next/standalone/server.js
```

First deployment only: run `npm run db:seed` and `npm run admin:create-owner` once.

## 🔐 Security

- **Headers:** per-request nonce Content Security Policy, HSTS, `X-Content-Type-Options`,
  `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options`.
- **Access:** admin routes require a session; sign-in attempts are rate limited and recorded.
- **Data:** database tables are closed to Supabase's public API (row-level security,
  server-only access), and connections verify TLS.
- **Secrets:** read from the environment only; builds and images contain no `.env`.

See the [Security report](docs/admin/06_SECURITY_REPORT.md). Please report vulnerabilities
privately to the repository owner, not in a public issue.

## 📚 Documentation

| Area | Documents |
|---|---|
| **Design** | [01 Architecture](docs/admin/01_ARCHITECTURE.md) · [02 Database design](docs/admin/02_DATABASE_DESIGN.md) · [04 Admin UI design](docs/admin/04_ADMIN_UI_DESIGN.md) |
| **Content** | [03 Content dependency matrix](docs/admin/03_CONTENT_DEPENDENCY_MATRIX.md) · [05 Publishing workflow](docs/admin/05_PUBLISHING_WORKFLOW.md) |
| **Assurance** | [00 Baseline audit](docs/admin/00_BASELINE_AUDIT.md) · [06 Security report](docs/admin/06_SECURITY_REPORT.md) · [07 Test results](docs/admin/07_TEST_RESULTS.md) |
| **Operations** | [08 Deployment guide](docs/admin/08_DEPLOYMENT_GUIDE.md) · [11 Supabase](docs/admin/11_SUPABASE_SETUP.md) · [12 Render](docs/admin/12_RENDER_DEPLOYMENT.md) · [13 Vercel](docs/admin/13_VERCEL_DEPLOYMENT.md) |
| **Users** | [09 Client user guide](docs/admin/09_CLIENT_USER_GUIDE.md) · [10 Final completion report](docs/admin/10_FINAL_COMPLETION_REPORT.md) |

## 🤝 Contributing

1. Create a branch from `main` (`feat/…`, `fix/…`, `docs/…`).
2. Make the change, with tests where behaviour changes.
3. Run `npm run check`.
4. Open a pull request. CI must pass, and Vercel posts a preview deployment.

Commit messages follow [Conventional Commits](https://www.conventionalcommits.org)
(`feat(scope): …`). Database changes go through Prisma migrations (`npm run db:migrate:dev`);
never edit an applied migration.

## 📄 License

Proprietary. © S&D Management Consultants. All rights reserved; not licensed for reuse
(`UNLICENSED` in `package.json`). The visual design derives from a commercially licensed template.

<div align="center">
<br />
<sub>Built with Next.js · Hosted on Vercel and Supabase</sub>
</div>
