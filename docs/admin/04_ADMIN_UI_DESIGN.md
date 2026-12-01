# 04 — Admin UI design

The admin panel is a dark, task-focused interface for one person: the Owner who keeps services,
industries, consultants, articles, FAQs and images up to date. It is an *operate* surface: being
quick to scan, consistent and predictable matters more than decoration. The public website's look is
not reused. The admin has its own stylesheet, and the public pages never load it (tested in
`tests/e2e/admin.spec.ts`).

> The brief referred to a supplied dashboard reference image. No image was in the repository or
> the conversation, so the design follows the written specification: tokens, dimensions and
> modules. See §8.

## 1. Tokens

Defined once in `src/app/admin/admin.css` as CSS custom properties (`--a-*`) and used by every
CSS Module. Nothing is styled inline: the Content-Security-Policy forbids inline styles.

| Token | Value | Use |
|---|---|---|
| `--a-header` | `#15346C` | Top bar (the SDMC brand blue) |
| `--a-bg` | `#181818` | Page background, inputs |
| `--a-sidebar` | `#141414` | Sidebar |
| `--a-card` | `#1C1C1C` | Panels, sections, tables |
| `--a-elevated` | `#242424` | Raised items (session rows, menus) |
| `--a-border` | `#303030` | Dividers and outlines |
| `--a-text` / `--a-muted` | `#F5F5F5` / `#AAAAAA` | Body text / secondary text |
| `--a-success`, `--a-warning`, `--a-danger` | green, amber, red tints | Status chips and notices only |
| `--a-focus` | `#E2C58A` (warm gold) | The focus ring, visible on every dark surface |

Text contrast is at least 4.5:1 on every background. Status is never shown by colour alone: each
chip also has a word ("Live", "Draft", "Archived") or an icon with a text label.

## 2. Layout

| Region | Desktop (≥ 1024 px) | Tablet and phone (< 1024 px) |
|---|---|---|
| Header | 64 px; brand, "View site", account menu | Same, with a menu button; compact below 720 px |
| Sidebar | 248 px; collapses to a 72 px icon rail (remembered per browser) | Off-canvas drawer behind the menu button; Escape closes it and returns focus |
| Content | Editors in two columns (form + Publication panel) | Publication panel below the form; below 720 px tables become stacked cards that label each cell |

No admin page scrolls sideways at 375, 768 or 1440 px. `tests/e2e/admin-content.spec.ts` checks
every module page at all three widths.

## 3. Navigation (only the approved modules)

**Workspace:** Dashboard · Services (with Categories) · Industries · Consultants · Knowledge
Centre (with Categories) · FAQs · Media Library.
**System:** Activity Log · My Account · Sign out.

There is no settings platform, user management, theme editor or page builder (brief §24, §31).

## 4. Shared patterns

- **List pages** (`src/components/admin/ui/table.module.css`): a filter bar using GET forms, so
  every filter is a shareable URL; a live result count; status chips; a clear empty state with the
  next action.
- **Editors** (`src/components/admin/editor/`): every content type uses the same `EditorShell`
  and `useDraftEditor`.
  - **Left column:** the form, in labelled sections.
  - **Right column:** the **Publication** panel. It shows the status ("Live", "Live — unpublished
    changes", "Draft", "Archived") and "All changes saved" or "You have unsaved changes". It holds
    the Save draft / Publish / Unpublish / Archive buttons, a checklist of what publication needs,
    and the **Revision history**.
  - Leaving with unsaved changes asks first.
- **Errors:** the server validates everything.
  - Failures appear in a notice at the top, which receives focus and links to each field.
  - Each field shows its own message, linked with `aria-describedby`.
- **Two-step confirmations:** used for actions that change the website or cannot be undone
  (archive, unpublish, restore a revision, delete an image, sign out other sessions).
  - The confirmation appears in place and names its consequence.
  - There are no browser `confirm()` dialogs.
- **Preview draft:** opens the saved draft in a new tab, rendered with the public components and
  marked "Visitors do not see this page".
- **Image picker:** a dialog to search, page through and upload into the Media Library. It is
  portalled to `<body>` because editors are forms themselves.

## 5. Pages

| Page | What it shows |
|---|---|
| Dashboard | Greeting; "What needs attention" (unpublished edits, missing approvals); a table per module with live, draft and archived counts and unpublished edits, all read from the database; media count and size; the last 8 activity entries; quick actions |
| Services, Industries, Consultants, Knowledge Centre, FAQs | Filterable lists and editors, as above. FAQs are grouped by where they appear (homepage or a service page) and can be reordered within a group |
| Media Library | Upload (JPEG, PNG or WebP, up to 10 MB), a searchable grid, and a detail page with alternative text, where the image is used, and delete (blocked while it is used) |
| Activity Log | Every recorded action, newest first, filtered by action, content type and date range; 50 per page; read-only |
| My Account | E-mail address (read-only), display name, password change, signed-in sessions with "Sign out other sessions", sign out |

## 6. Accessibility

- Every control has a visible label.
- Icons are `aria-hidden` and always sit next to text, or carry an accessible name in the collapsed
  rail.
- A skip link and landmarks (`banner`, `complementary`, `main`) are present, and headings are
  ordered.
- Keyboard: everything is reachable in order, and the drawer and dialogs return focus when closed.
- Motion is limited to short transitions and respects `prefers-reduced-motion`.

## 7. Implementation notes

- CSS Modules only, plus the token sheet. Icons come from `lucide-react`.
- There is no client-side data fetching for content: pages are Server Components, and changes go
  through Server Actions.
- The React Compiler lint rules apply, so the editor hook uses plain functions rather than manual
  `useCallback` memoisation.

## 8. Known gaps

- The reference image mentioned in the brief was not available. If it differs from this
  implementation, the token table above is the place to align colours, and §2 the place to align
  dimensions.
- The logo in the admin header is a text wordmark ("SDMC Admin"), not a supplied logo file.
