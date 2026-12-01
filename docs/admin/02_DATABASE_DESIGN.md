# 02 — Database design

- **Engine:** PostgreSQL 16 or later (developed and tested on 18).
- **Tooling:** Prisma 7 with the `pg` driver adapter.
- **Schema:** `prisma/schema.prisma`.
- **Migrations:** `prisma/migrations/`, applied with `npm run db:migrate` (`prisma migrate deploy`).
- **Timestamps:** every one is `timestamptz`, stored in UTC. The admin UI displays Asia/Colombo time.

## 1. Tables

| Table | Purpose | Notes |
|---|---|---|
| `admin_user`, `admin_session`, `admin_account`, `admin_verification` | The single Owner account and its sessions (Better Auth's model) | Passwords are stored only as scrypt hashes in `admin_account.password`. |
| `login_attempt` | Rate limiting of sign-in | Stores a SHA-256 of the identifier, never the e-mail address, password or IP in clear. |
| `service_category` | Groups of services (live record, not versioned) | Its slug stays locked while it has published services. |
| `service` | Service pages | Approval status is kept apart from publication status. |
| `service_relation` | Owner-chosen related services, with order | |
| `industry`, `industry_service` | Industries served, and their related services | |
| `consultant` | Consultant profiles | `internal_note` is admin-only. A missing photo keeps the placeholder; nothing is invented. |
| `article_category` | Knowledge Centre categories | Title and slug are unique. |
| `article` | Knowledge Centre articles | Structured `body` (JSON blocks). `approved` is required to publish. |
| `faq` | General and service FAQs | `service_id` null = general (homepage). Answers may use the allowed `{{ … }}` placeholders. |
| `media_asset` | Uploaded images (metadata; the file is in object storage) | `sha256`, dimensions, alt text. |
| `content_revision` | **Immutable** published snapshots | Unique `(entity_type, entity_id, revision_number)`. |
| `activity_log` | **Append-only** audit trail | Actor name is copied, so entries survive the user. |
| `import_record` | Register of imported records (`service:tax-advisory` → id) | Makes the import idempotent and non-resurrecting. |

## 2. Publishable records

Services, industries, consultants, articles and FAQs share the same lifecycle columns:

| Column | Meaning |
|---|---|
| `status` | `DRAFT`, `PUBLISHED` or `ARCHIVED` |
| `published_revision_id` | The revision the public website shows. Null = nothing public. |
| `published_at` | When the current public revision was published |
| `has_unpublished_changes` | True when the draft differs from the published snapshot (computed on save) |
| `version` | Optimistic concurrency. Every write requires the version the editor loaded, and increments it. |
| `display_order` | Live ordering. Reordering applies at once and is logged. |

The row itself is the **draft working copy**. Saving a draft never touches the published
revision. Publishing validates the draft against the snapshot schema, writes a new
`content_revision`, and points `published_revision_id` at it, all in one transaction.

## 3. Integrity rules

- **Append-only at database level.** Triggers (in the init migration) reject `UPDATE` and
  `DELETE` on `content_revision` and `activity_log` (`WHEN pg_trigger_depth() < 1`, so the
  `ON DELETE SET NULL` of an actor reference still works). `TRUNCATE` is used only by the test
  helpers against a database whose name ends in `_test`.
- **Foreign keys:**
  - Categories, services referenced by industries or FAQs, and media referenced by drafts use
    `ON DELETE RESTRICT`, so nothing in use can disappear.
  - Revisions keep the media they used in `media_ids`, and the media library refuses to delete
    an image any revision references.
- **Slug lock.** A slug cannot change after the first publication (any revision exists), so
  public URLs stay stable.
- **Deletion policy.** Publishable content is archived, never hard-deleted. Only service
  categories (with mandatory reassignment of their services, republished as new revisions),
  unused article categories and unused images can be deleted.
- **Activity summaries** name what changed (field names, titles). They never contain passwords,
  tokens or full content.

## 4. Indexes

- `(status, display_order)` on each publishable table: public lists and admin filters.
- `(entity_type, entity_id)` on revisions: history.
- `created_at`, `(action, created_at)` and `(entity_type, created_at)` on the activity log:
  filtered, paged views.
- `(key, created_at)` on login attempts: the rate-limit window.

## 5. Configuration import

`npm run db:seed` → `src/server/seed/import-config.ts` imports the validated `sdmc/src/config`
content in one transaction:

| Content | Imported |
|---|---|
| Service categories | 6 |
| Services (slugs preserved) | 11 |
| FAQs | 29 |
| Industries | 6 |
| Consultants | 1 |
| Article categories | 7 |
| Articles | 0 (none are approved today) |

Content that is public today becomes published revision 1, created by "System". Re-running skips
every key already in `import_record`: owner edits are never overwritten, and records the owner
deleted are never brought back.

## 6. Environments and backups

- **Local cluster:** `npm run db:local -- init` creates a private cluster on `127.0.0.1:55432`
  with a random password. It holds `sdmc_cms` (development) and `sdmc_test` (destructive tests).
- **Docker:** `docker compose up -d db` is the alternative.
- **Backups and restore:** see [08_DEPLOYMENT_GUIDE.md](08_DEPLOYMENT_GUIDE.md). In short, use
  daily `pg_dump --format=custom` plus object-storage versioning, and test a restore before
  go-live.
