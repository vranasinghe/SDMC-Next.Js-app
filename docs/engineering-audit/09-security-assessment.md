# 09 — Security assessment

Scope: source review and controlled checks against the **local** production build and test
database. Live systems: passive `GET` requests to the owner's own deployment only. No penetration
testing.

## Confirmed vulnerabilities

| ID | Severity | Status | Evidence | Remediation |
|---|---|---|---|---|
| SEC-1 | P1 (dependency) | VERIFIED → Fixed in PR #4 | `npm audit --omit=dev` on `main`: 3 high (GHSA-7589-6fvf-x4pw, `effect` ≤ 3.22.0 via `@prisma/config` 7.10.1). Reached only by the Prisma CLI config loader, not by request handling | `overrides.effect = 3.22.6`; audit 0; Prisma CLI re-verified |

No exploitable application vulnerability was confirmed.

## Controls verified

| Risk | Control | Evidence | Status |
|---|---|---|---|
| Broken access control / IDOR | `requireAdmin()` in 26/26 actions, 26/27 admin pages (the 27th is the data-less 404); proxy redirect; private media hidden | script check; curl 307/404 | VERIFIED PASS |
| Authentication | scrypt hashing (Better Auth); database sessions, 8 h idle / 24 h absolute; no registration | code + `auth.test.ts` | VERIFIED PASS |
| Brute force | Per account and per address budgets, attempts recorded and purged | e2e "repeated failures pause signing in" | VERIFIED PASS |
| Account enumeration | One generic wrong-credentials message | e2e "a wrong password gets one generic answer" | VERIFIED PASS |
| Session cookies | `__Secure-` prefix, `HttpOnly`, `Secure`, `SameSite=Lax` | `06_SECURITY_REPORT.md` §2, `auth.ts:50-51` | CODE REVIEW ONLY |
| CSRF | Server Actions only; Next.js Origin check; forged action → 400 | curl | VERIFIED PASS |
| XSS | Nonce CSP; React escaping; two allow-listed `dangerouslySetInnerHTML` (constant script; JSON-LD with `<` → `<`) | `JsonLd.tsx:7`; CSP header | VERIFIED PASS |
| SQL injection | Prisma parameterised queries; no `$queryRawUnsafe` | grep | VERIFIED PASS |
| Uploads | Bytes re-encoded by sharp, format from content, 10 MB and pixel limits, random storage keys, `nosniff`, private by default | `media/process.ts:9,26-37` | VERIFIED PASS (tests) |
| Path traversal | id regex in `/media`; keys server-generated | curl 404 | VERIFIED PASS |
| Open redirect | `safeAdminPath` limits `next=` to admin paths | `admin-auth.test.ts:28`; e2e | VERIFIED PASS |
| Clickjacking | `X-Frame-Options: DENY`, CSP | header check | VERIFIED PASS |
| Information disclosure | No stack traces in error responses; staging `noindex` | curl grep | VERIFIED PASS |
| Secrets | `.env` ignored; no credentials in tracked files; Supabase CA is public | git grep | VERIFIED PASS (HEAD) |
| Database exposure | RLS on, no public-role policies, so Supabase's REST API reads nothing | `schema-security.test.ts` | VERIFIED PASS |
| TLS to database | `verify-full` with a pinned CA | connection behaviour during setup | VERIFIED PASS |
| SSRF, JWT, tenant isolation | — | no outbound fetches, no JWTs, single tenant | NOT APPLICABLE |

## Potential risks (not confirmed vulnerabilities)

| ID | Risk | Severity | Note |
|---|---|---|---|
| SEC-2 | Password-only sign-in (no 2FA) | P2 | Recommended before go-live |
| SEC-3 | Rate limit depends on the platform's real-IP header | P3 | `x-real-ip` documented for Vercel; Render header unconfirmed |
| SEC-4 | HSTS without `preload` | P3 | Needs the final domain |
| SEC-5 | App uses the Supabase owner role | P3 | Least-privilege role recommended |
| SEC-6 | No independent penetration test | — | Before handling personal data (the consultation form is inert) |
| SEC-7 | Full Git history not scanned for secrets | P3 | Only HEAD scanned; run gitleaks or similar |
| SEC-8 | Vercel deploys unprotected `main` | P3 | See VC-1, VC-3 |
