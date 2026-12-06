# 13 — Deploying to Vercel

Vercel runs the site as serverless Node.js functions. The database is Supabase PostgreSQL
([11_SUPABASE_SETUP.md](11_SUPABASE_SETUP.md)), and uploaded images go to Supabase Storage,
because function file systems are temporary. (For Render, see [12_RENDER_DEPLOYMENT.md](12_RENDER_DEPLOYMENT.md).)

What is already configured in the repository:

- `vercel.json`: functions run in **Tokyo (`hnd1`)**, next to the Supabase project (ap-northeast-1).
- `next.config.ts` traces `certs/*.crt` into every function, so `sslrootcert=certs/…` resolves on Vercel.
- Build: Vercel detects Next.js and runs `npm run build` (assets sync, then build). No custom
  commands are needed.

## Before you start: limits that matter for this site

| Limit | Effect | What to do |
|---|---|---|
| **Request body 4.5 MB** (default) | Media-library uploads larger than 4.5 MB fail with `413`. The admin otherwise accepts images up to 10 MB | Upload images under 4.5 MB, or on Pro enable the 20 MiB beta (fluid compute, Performance memory, `VERCEL_SUPPORT_LARGE_REQUEST_BODY=1`) |
| **Plan terms** | Check whether Vercel's Hobby plan terms allow a business website | Use Pro if they do not |
| **Database connections** | Many function instances can open connections at once | Use Supabase's **transaction pooler** (port 6543) with a small pool, as below |

Tested before this guide was written: the production build against the transaction pooler (port
6543) served 30 repeated page loads (200s, plus correct 404s) with no errors.

## 1. Prepare Supabase (once)

1. **Storage bucket**: create a **private** bucket `sdmc-media`, then copy the S3 **endpoint** and
   create an S3 **access key** (Project Settings → Storage). Same steps as 12, §1.
2. **Runtime connection string**: take the `DATABASE_URL` line from your local `.env` and change
   only the port **5432 → 6543** (the transaction pooler). Keep everything else, including
   `?sslmode=verify-full&sslrootcert=certs%2Fsupabase-prod-ca-2021.crt`.

## 2. Create the Vercel project

**Dashboard:** vercel.com → **Add New → Project** → import `vranasinghe/SDMC-Next.Js-app` from GitHub.
Framework: Next.js (detected). Leave the build and output settings at their defaults.

**Or CLI** (installed): `vercel link`, then add the variables with `vercel env add <NAME> production`.

## 3. Environment variables (Production)

| Key | Value |
|---|---|
| `SDMC_ENV` | `staging` until the real domain is connected (noindex), then `production` |
| `DATABASE_URL` | the **6543** connection string from step 1 |
| `DATABASE_POOL_MAX` | `3` |
| `BETTER_AUTH_SECRET` | a new random value: `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"` |
| `BETTER_AUTH_URL` | the production address, e.g. `https://sdmc-next-js-app.vercel.app` (update after the first deploy if Vercel assigns a different one) |
| `SDMC_CLIENT_IP_HEADER` | `x-real-ip` (Vercel's client-address header, used for sign-in rate limiting) |
| `MEDIA_STORAGE` | `s3` |
| `MEDIA_S3_BUCKET` | `sdmc-media` |
| `MEDIA_S3_REGION` | `ap-northeast-1` |
| `MEDIA_S3_ENDPOINT` | the Supabase S3 endpoint |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | the Supabase S3 access key pair (secret: never in a file or chat) |

Do not add `DIRECT_URL` or `HOSTNAME`: migrations run from your computer, and Vercel handles ports.
`SDMC_ENV` is read at build time, so redeploy after changing it.

## 4. Deploy and check

1. Click **Deploy** (or `vercel --prod`).
2. Check `/`, one service page, `/services/does-not-exist` (must show the 404 page), and `/admin/login`.
3. Create the Owner once from your computer (`.env` points at Supabase): `npm run admin:create-owner`.
4. Upload an image under 4.5 MB and confirm it still shows after a redeploy.

## Each release

- Run `npm run db:migrate` from your computer **before** deploying a release that adds a migration.
- Pushes to `main` deploy to production automatically. Other branches get preview deployments:
  those use the **Preview** environment variables, so either leave them unset (previews fail to
  start) or point them at a separate test database, never at production data you cannot lose.

## Going live

Project → **Settings → Domains**: add the domain and its DNS records. Then set `SDMC_ENV=production`
and `BETTER_AUTH_URL=https://<your domain>`, and redeploy.
