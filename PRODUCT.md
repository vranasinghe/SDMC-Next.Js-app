<!-- impeccable:product-schema 1 -->
# SDMC — Product

## Platform

web

## What it is

SDMC is a Sri Lankan finance, tax and business-consulting practice. The product has two surfaces:

- **The public website** (sdmc.lk): services, industries, consultants, the Knowledge Centre and a
  consultation page whose form deliberately transmits nothing. Its design, SEO and privacy
  behaviour are fixed and must not change.
- **The admin panel** (`/admin`): a private, focused content-management system with which one
  Owner keeps the website's services, industries, consultant profiles, articles, FAQs and images
  up to date, and publishes changes without a rebuild.

## Who uses the admin

One Owner account, provisioned from the command line. No other roles, no registration.

- *Inferred (not confirmed):* the Owner is an SDMC partner or office manager, fluent with office
  software but not a developer. The panel must explain itself in plain business language
  (draft, publish, archive), never database or deployment terms.
- *Inferred:* most work happens at a desk on a laptop or desktop; the phone is for checking what
  is live and making a small correction. Every screen must work on a phone, but density is tuned
  for desktop.
- Usage is occasional (a few sessions a month, bursts around tax-season articles), so the panel
  cannot rely on remembered conventions: states and next steps are always visible.

## What success looks like

- The Owner can see at a glance what is live, what is still a draft and what has unpublished
  edits, and act on it in one click.
- Nothing reaches the public site by accident: drafts are private, publishing is explicit,
  every publication is a restorable revision, and every change is in the activity log.
- Professional claims stay honest: no invented degrees, certifications, memberships or
  experience; articles need explicit professional approval before publication.

## Constraints

- Security first: server-side authorisation on every read and mutation, strict nonce CSP (no
  inline styles), rate-limited sign-in, no secrets or deployment settings in the UI.
- Accessibility: *inferred target* WCAG 2.2 AA (contrast, keyboard operation, focus visibility,
  reduced motion).
- Times are shown in Asia/Colombo.
- Out of scope: page builders, homepage/About editors, navigation, branding, SEO or legal-page
  management, user management, analytics, enquiries, payments, appointments.

## Brand commitments

- Admin theme pinned by the brief: dark neutrals (bg #181818, sidebar #141414, card #1C1C1C,
  elevated #242424, border #303030, text #F5F5F5 / #AAAAAA) under an SDMC navy header (#15346C).
- Brand palette from the website: navy, blue #1769C2, red #B82D32, gold #C6A15B (the brand's
  accent on dark grounds). Faces: Fira Sans (headings, UI) and Rubik (public body text), both
  self-hosted.
