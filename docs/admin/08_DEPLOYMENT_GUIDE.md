# 08 — Deployment guide

For the developer or host who installs, runs and maintains the site. Nothing in this repository
deploys automatically. Every deployment is a deliberate, manual step.

## 1. What changes compared with the static site

The original site was a static export (`out/`, HTML files on Cloudflare Pages). With the admin
panel, the site is a **Node.js server** that reads PostgreSQL on every request. That is what lets a
publication appear without a rebuild.

| | Static site (before) | This application |
|---|---|---|
| Runtime | None (files on a CDN) | Node.js ≥ 24 (`node server.js`) or the Docker image |
| Data | Files in `sdmc/src/config` | PostgreSQL ≥ 16 for editable content, plus the same config files for site identity |
| Uploads | — | Persistent storage: an S3-compatible bucket, or a persistent volume |
| Secrets | None | `DATABASE_URL`, `BETTER_AUTH_SECRET`, storage credentials |
| Deploy | Upload `out/` | Build, migrate, start the server |

`.github/workflows/deploy-staging.yml` uploads a static export and **no longer matches this
architecture**. Do not use it for the admin-enabled site. Replace or remove it when a hosting
platform is chosen (§9).

## 2. Local development

Requirements: Node.js 24+, and either the PostgreSQL 16+ binaries or Docker.

```powershell
cd SDMC-Next.Js-app                   # the repository root
npm ci
Copy-Item .env.example .env          # then edit .env
npm run db:local -- init             # private PostgreSQL on 127.0.0.1:55432; writes both URLs to .env
# or, with Docker:  set POSTGRES_PASSWORD in .env, then  docker compose up -d db  (port 55433)
npm run db:migrate                   # apply migrations
npm run db:seed                      # import today's website content (idempotent)
npm run admin:create-owner           # create the Owner (asks for name, e-mail, hidden password)
npm run dev                          # http://localhost:3000, admin at /admin
```

Uploaded images go to `.data/media` (git-ignored) unless `MEDIA_STORAGE` says otherwise.
`npm run db:local -- start|stop|status` manages the local cluster.

## 3. Environment variables

See `.env.example` for the full list with comments. In production, set them as host environment
variables, never in a file inside the image.

| Variable | Required | Notes |
|---|---|---|
| `SDMC_ENV` | yes | `production` for the live site, `staging` otherwise. **Must match the build** (§4) |
| `DATABASE_URL` | yes | PostgreSQL connection string, with verified TLS where the provider supports it (`?sslmode=verify-full`, plus `sslrootcert=certs/….crt` for a private CA such as Supabase's; see `11_SUPABASE_SETUP.md`) |
| `DIRECT_URL` | with a transaction pooler | Connection used by `npm run db:migrate`; Prisma CLI TLS syntax (`sslmode=require&sslaccept=strict&sslcert=…`) |
| `BETTER_AUTH_SECRET` | yes | 32+ random characters, unique per environment. Changing it signs everyone out |
| `BETTER_AUTH_URL` | yes | The public origin, e.g. `https://www.sdmc.lk` |
| `MEDIA_STORAGE` | yes in production | `s3` (recommended) or `fs` with a persistent volume |
| `MEDIA_S3_BUCKET`, `MEDIA_S3_REGION`, `MEDIA_S3_ENDPOINT` | with `s3` | Endpoint only for non-AWS services (R2, MinIO …). Credentials come from `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` or the host's role |
| `MEDIA_STORAGE_DIR` | with `fs` | An absolute path on a persistent volume |
| `SDMC_CLIENT_IP_HEADER` | recommended | The header the platform sets with the real client IP (e.g. `cf-connecting-ip`), for sign-in rate limiting |
| `DATABASE_POOL_MAX` | no | Connections per process (default 10) |

## 4. Build and release

Security headers and redirects are fixed at build time, so **one build serves one environment**.
The server refuses to start if `SDMC_ENV` differs from the build's.

**Render:** `render.yaml` defines the service; follow [12_RENDER_DEPLOYMENT.md](12_RENDER_DEPLOYMENT.md).
**Vercel:** `vercel.json` sets the Tokyo region; follow [13_VERCEL_DEPLOYMENT.md](13_VERCEL_DEPLOYMENT.md).

**Option A — Node.js host**

```powershell
$env:SDMC_ENV = "production"
npm ci
npm run build                        # .next/standalone (static files copied in, any .env removed)
npm run db:migrate                   # against the production DATABASE_URL, before starting
node .next/standalone/server.js      # HOSTNAME / PORT from the environment
```

**Option B — Docker** (build from the repository root)

```powershell
docker build --build-arg SDMC_ENV=production -t sdmc-web .
docker build --target tools -t sdmc-tools .
docker run --rm -e DATABASE_URL=… sdmc-tools npm run db:migrate
docker run -d -p 3000:3000 --env-file production.env sdmc-web
```

> The Dockerfile has not been built on the development machine (the Docker daemon was not
> available). Build and smoke-test it on the target platform first.

**Release checklist**
1. Back up the database (§7).
2. Run `npm run db:migrate`.
3. Start the new version.
4. Check `/`, one service page, `/admin/login` and an image.
5. Sign in, open the Dashboard, and confirm the counts look right.

Migrations are forward-only. To roll back, deploy the previous build and restore the backup taken
in step 1 if a migration changed data.

**First production deployment only:**
- run `npm run db:seed` once to import the current website content;
- run `npm run admin:create-owner` once.

## 5. The Owner account

There is exactly one administrator, and no registration or e-mail reset.

- **Create:** `npm run admin:create-owner`. In a container, use
  `… --name "…" --email "…" --password-stdin < secret.txt`. Passwords are never accepted as
  arguments.
- **Forgotten password:** `npm run admin:create-owner -- --reset-password`. This sets a new password,
  signs out every session and clears any sign-in lock.
- **Change the e-mail address:** not offered in the interface (it is the sign-in identity). Run this
  against the database, then reset the password:
  ```sql
  UPDATE admin_user SET email = 'new.address@example.com' WHERE email = 'old.address@example.com';
  ```
- The Owner changes their own name and password, and signs out other sessions, under **My Account**.

## 6. Storage

- **S3-compatible bucket (recommended).**
  - Make it private: the application serves images itself through `/media/<id>/<name>` and decides
    per request whether an image is public.
  - Give the credentials `s3:GetObject`, `s3:PutObject` and `s3:DeleteObject` on that bucket only.
  - The S3 driver is covered by unit tests with a fake client. **Upload, view and delete one image on
    staging before go-live** to confirm the real bucket works.
- **Filesystem.** Only with a volume that survives redeploys and restarts, and is backed up with the
  database.

## 7. Backup and restore

The database holds all editable content, revisions, the activity log and the account. The bucket or
volume holds the image files. Back up both together.

```powershell
# Backup (custom format, compressed)
pg_dump --format=custom --no-owner --file "sdmc-$(Get-Date -Format yyyyMMdd-HHmm).dump" $env:DATABASE_URL
# Restore into an EMPTY database
pg_restore --no-owner --dbname $env:DATABASE_URL sdmc-20261203-0900.dump
```

- **Frequency:** daily automated backups with point-in-time recovery from the database provider
  where available, plus a manual dump before every release. Keep at least 30 days.
- **Storage:** enable bucket versioning, or copy the media volume alongside the dump.
- **Test the restore** into a staging database at least once before go-live, then every quarter.
  Restoring keeps revision history and the activity log, because they are ordinary tables.

## 8. Operations

- **Logs:** the server logs to stdout. Invalid published snapshots are skipped and logged, never
  rendered.
- **Health check:** `GET /` returns 200.
- **Restarts lose nothing:** all state is in PostgreSQL and storage. Journey J18 starts a second
  server process and reads the content.
- **Scaling:** several instances can share one database and bucket. There is no in-memory state
  apart from per-request caches.
- **Search engines:** staging is `noindex` with `robots.txt` disallowing all. Only a
  `SDMC_ENV=production` build publishes `sitemap.xml`, and only with published content.

## 9. Open decisions for the go-live

| Decision | Options |
|---|---|
| Hosting platform | Any Node.js 24 host or container platform with HTTPS, e.g. a VPS behind Caddy or Nginx, Render, Fly.io, Railway, Azure App Service |
| Database | Managed PostgreSQL 16+ with automated backups (e.g. Neon, Supabase, RDS, Azure) |
| Storage | Cloudflare R2, AWS S3, or a persistent volume |
| CI | `.github/workflows/sdmc-nextjs.yml` runs the Edge, Firefox and WebKit projects. Add the `journeys` project (it needs the Edge browser) and replace `deploy-staging.yml` |
| Two-factor sign-in | Recommended before go-live (06 §9, S-1) |
