# 05 — Publishing workflow

Services, industries, consultants, articles and FAQs follow one lifecycle, implemented once in
`src/server/publishing/engine.ts`. Each content type plugs in through an adapter
(`src/server/publishing/adapters.ts`), which builds its snapshot and names its validation schema.

```
          Save draft (any time)
            ┌───────┐
            ▼       │
 New ──▶ DRAFT ─────┘ ──Publish──▶ PUBLISHED ──Save draft──▶ PUBLISHED + "unpublished changes"
            ▲                          │   ▲                         │
            │◀────────Unpublish────────┘   └──────Publish changes────┘
            │
 any ──Archive──▶ ARCHIVED ──Restore from archive──▶ DRAFT
```

## 1. Draft and published versions are separate

- **The draft** is the row in the content table (`service`, `industry` …). *Save draft* validates
  it (Zod, draft rules: incomplete is allowed, unsafe is not) and writes it in one transaction with
  an activity entry. Saving never changes the website.
- **The published version** is an immutable **revision** (`content_revision`): a JSON snapshot
  validated against the *publication* schema (complete, every reference checked). The content row
  points at it with `publishedRevisionId`. Database triggers make revisions append-only.
- The public website reads **only** published snapshots (`loadPublishedContent`). A draft can
  never leak, and a half-finished edit can never replace what visitors see. Journey J13 tests this.

"Unpublished changes" (`hasUnpublishedChanges`) is recomputed after every save by comparing the
draft's snapshot with the published one. Editing a field and changing it back clears the flag.

## 2. Operations

Every operation is **one database transaction**: validate, write, record one activity entry. Each
one carries the version the editor loaded (optimistic concurrency). If the item changed in another
tab, the operation is refused with "changed elsewhere" and nothing is overwritten.

| Operation | Effect | Activity entry |
|---|---|---|
| Save draft | Validates and stores the draft; recomputes "unpublished changes" | `CREATE` / `UPDATE` with a summary of changed fields |
| Publish | Validates the full draft against the publication rules and references; writes revision *n + 1*; makes it live | `PUBLISH` "Published revision n" |
| Unpublish | Clears the live pointer; the item becomes a draft; content and revisions are kept | `UNPUBLISH` |
| Archive | Takes it off the website and out of default lists | `ARCHIVE` |
| Restore from archive | Back to draft (not live) | `UNARCHIVE` |
| Restore a revision | Re-validates the old snapshot against **today's** rules and records, writes it back into the draft, and publishes it as a **new** revision. History is never rewritten | `RESTORE_REVISION` "Restored revision 1 and published it as revision 4" |

When publication is refused, the server returns each failing field. The editor's notice links to
them, for example "Meta description should be at least 50 characters" or "Related services:
choose at least one".

**Items without a lifecycle.** Some changes apply immediately and are recorded in the Activity Log:
- service categories and article categories (they hold no draft text);
- FAQ order within a group;
- image alternative text in the Media Library.

## 3. Visibility on the public website

Pages are rendered per request (`dynamic`). There is no build step and no cache to purge, so a
publication shows on the next page load. Journeys J6–J12 test this.

| Content | Where it appears |
|---|---|
| Service | `/services`, `/services/<slug>`, homepage cards, related services, consultation form options, the sitemap |
| Industry | `/industries` |
| Consultant | The consultant sections on `/about` and the homepage |
| Article | `/knowledge-centre` (including its search), `/articles/<slug>`, the sitemap (production) |
| FAQ | The homepage FAQ (General) or the service page it belongs to |
| Image | Wherever published content uses it. The file is public only while a published revision references it; otherwise `/media/...` answers 404 to visitors |

Unpublishing or archiving removes the item from all of these on the next request: `/articles/<slug>`
returns 404 and the sitemap drops it. Journey J19 tests this.

## 4. Preview

**Preview draft** opens `/preview/<type>/<id>`. The server:
- builds the saved draft's snapshot;
- validates it with the publication rules;
- renders the real public component with that one item swapped in (`PreviewOverride`).

Nothing is written.

If the draft could not be published yet, the preview lists what is missing instead. Preview pages:
- are for signed-in admins only;
- send `X-Robots-Tag: noindex` and `Cache-Control: no-store`;
- show the banner "Visitors do not see this page".

The preview shows the last *saved* draft. Unsaved form changes are not included, and the button
says so.

## 5. Revision history

The editor's **Revision history** panel lists every publication with its number, note, time and
author, and marks the one on the website. "Restore this version…" asks for confirmation first:

> Publish revision 2 again? The website shows it at once, and your current draft changes are
> replaced.

It is disabled while the form has unsaved changes. After a restore, the editor reloads with the
restored content and the notice "Earlier version restored".

## 6. Activity Log

`activity_log` is append-only (database trigger) and written in the same transaction as the
change it records. It stores:
- the action and content type;
- the item id and label;
- a plain-language summary;
- the actor's id and name;
- the time.

It never stores passwords, tokens, e-mail addresses of failed sign-ins, client IP addresses or form
contents. `/admin/activity` lists it with filters; the interface cannot edit or delete entries.
