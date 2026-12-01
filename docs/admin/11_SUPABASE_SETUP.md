# Supabase database setup

Supabase hosts the existing PostgreSQL database. Prisma, Better Auth, the publishing engine and local media storage keep their existing responsibilities. No browser Supabase client, public API key or replacement authentication system is needed.

## Connection settings

In the Supabase project, open **Connect** and copy the exact host and username. Use a dedicated project for SDMC. Percent-encode reserved characters in the database password. Put credentials only in the git-ignored `.env` or deployment secrets.

- `DATABASE_URL`: runtime connection. For the current long-running Node server, use the Session pooler on port 5432, or a direct connection where IPv6 is available. For serverless deployments use the Transaction pooler on 6543, with the options recommended in Supabase's Prisma guide.
- `DIRECT_URL`: migrations and Prisma CLI. Use the direct connection on 5432, or Session pooler on 5432 for IPv4-only networks. Never use the transaction pooler for migrations. If omitted, CLI commands retain the local `DATABASE_URL` behavior.
- `DATABASE_POOL_MAX`: existing per-process pool limit (default 10); choose a value within your project's connection budget and account for multiple server processes.
- Require verified TLS for remote connections (see below). Do not disable certificate verification as a workaround.
- The project's publishable and secret API keys are not used: there is no `supabase-js` client. Do not store them in `.env`.

Copy the strings from **Connect → ORM → Prisma** and ignore that panel's install steps (`npm install prisma`, `npx prisma init`, `.env.local`): Prisma is already configured, and `prisma.config.ts` reads only `.env`. Replace `[YOUR-PASSWORD]` and percent-encode reserved characters (`#` → `%23`, `$` → `%24`, `&` → `%26`, `@` → `%40`, `/` → `%2F`). An unencoded `#` truncates the URL. A password of letters and digits avoids encoding entirely.

## TLS certificate verification

Supabase's certificates chain to **Supabase Root 2021 CA**, which is not in Node's or Windows' trust store. Without it, a verified connection fails with `self-signed certificate in certificate chain` (node-postgres) or `P1011 … root certificate which is not trusted` (Prisma CLI).

1. In Supabase, open **Project Settings → Database → SSL Configuration → Download certificate** (`prod-ca-2021.crt`).
2. Save it as `certs/supabase-prod-ca-2021.crt`. It is a public certificate (no private key), so it is committed: `.gitignore` excludes `*.crt` except `certs/*.crt`. `npm run build` copies `certs/*.crt` into `.next/standalone/certs`, so the deployed server resolves the same relative path from its working directory.
3. Add the TLS parameters. The two URLs are read by different clients, and each ignores the other's parameter names:

| Variable | Read by | TLS parameters |
|---|---|---|
| `DATABASE_URL` | the site at runtime, seed, `db:check` (node-postgres via `@prisma/adapter-pg`) | `sslmode=verify-full&sslrootcert=certs/supabase-prod-ca-2021.crt` |
| `DIRECT_URL` | Prisma CLI: `db:migrate`, `prisma migrate status` | `sslmode=require&sslaccept=strict&sslcert=certs/supabase-prod-ca-2021.crt` |

```env
DATABASE_URL="postgresql://postgres.PROJECT_REF:ENCODED_PASSWORD@aws-X-REGION.pooler.supabase.com:5432/postgres?sslmode=verify-full&sslrootcert=certs/supabase-prod-ca-2021.crt"
DIRECT_URL="postgresql://postgres.PROJECT_REF:ENCODED_PASSWORD@aws-X-REGION.pooler.supabase.com:5432/postgres?sslmode=require&sslaccept=strict&sslcert=certs/supabase-prod-ca-2021.crt"
```

Relative certificate paths resolve from the working directory, so run commands from the project root. Prisma CLI silently ignores `sslrootcert`, and `sslmode=require` alone does not make it verify the chain: `sslaccept=strict` with `sslcert` is what enforces verification (without `sslcert` the connection is refused, which confirms it). The certificate expires on 2031-04-26; replace the file if Supabase rotates its CA.

Use the database owner or a dedicated trusted Prisma role as described in Supabase's Prisma guide. With the RLS migration, a runtime role must own the SDMC tables or have BYPASSRLS. Never use `anon` or `authenticated` as the server database user. The application still enforces all admin, publishing and private-media authorization.

## Initialize an empty dedicated project

Disable the Supabase Data API when the project is used solely through Prisma. Review the target connection before applying migrations.

```sh
npm run db:generate
npm run db:migrate
npm run db:check
```

The new server-only-access migration enables RLS and revokes PUBLIC and Supabase API-role privileges on all 18 app tables and Prisma's migration table. No public policies are created, preserving draft/session/media privacy. Apply the migration with the table-owning role. This does not modify Supabase's auth or storage schemas or delete SDMC rows. Keep these restrictions when adding tables in future migrations.

For a confirmed empty project only, `npm run db:seed` imports the starter content and `npm run admin:create-owner` provisions the Owner. Do not run either as an automatic replacement for migrating an existing site's data. Restart the app after changing connection settings.

## Existing SDMC content

Changing URLs does not transfer local content, owners or uploaded files. Before switching an existing site, back up its database and media, plan a PostgreSQL export/restore into the dedicated Supabase project, and preserve migration history. Check the target for existing objects before importing. Uploaded images remain in the configured filesystem/S3 storage; Supabase Database alone does not move media files. Never reset a populated project.

## Local tests

Keep `TEST_DATABASE_URL` on the isolated local `sdmc_test` database. Test migration setup overrides both `DATABASE_URL` and `DIRECT_URL` with that validated test URL, so a cloud migration URL cannot be inherited accidentally. Do not point destructive tests at the Supabase application database (`postgres`).

## Connection status

Verified on 2026-12-06 against a dedicated Supabase project (Session pooler, `ap-northeast-1`): verified-TLS login with the certificate above, both migrations applied with `npm run db:migrate`, starter content seeded, and `npm run db:check` passing. All 19 public tables have RLS enabled, and `anon` / `authenticated` hold no privileges on them. Existing local content and uploaded media were not transferred.

## Troubleshooting

| Symptom | Cause |
|---|---|
| `Invalid URL`, or `db:check` fails before connecting | Unencoded reserved character in the password (often `#`) |
| `28P01 password authentication failed` | Wrong database password; reset it in Project Settings → Database |
| `SELF_SIGNED_CERT_IN_CHAIN` / `P1011 … not trusted` | CA certificate missing, or the wrong TLS parameters for that variable |
| `P1011 … cert file not found` | `sslcert` path wrong, or command not run from the project root |

References: [Supabase Prisma guide](https://supabase.com/docs/guides/database/prisma), [connection methods](https://supabase.com/docs/guides/database/connecting-to-postgres), [RLS and grants](https://supabase.com/docs/guides/database/postgres/row-level-security).
