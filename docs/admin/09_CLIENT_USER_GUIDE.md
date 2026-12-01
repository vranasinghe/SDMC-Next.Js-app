# 09 — Admin panel: user guide

This guide is for the person who keeps the SDMC website up to date. You do not need any technical
knowledge.

## The one idea to remember

Everything you edit is a **draft** until you press **Publish**.

- **Save draft** keeps your work safe. Visitors **do not** see it.
- **Publish** puts it on the website **immediately**. There is no waiting and no developer needed.
- Every publication is kept in the **Revision history**, so you can always go back to an earlier
  version.

The **Publication** panel on the right of every editor tells you where you stand:

| It says | Meaning |
|---|---|
| **Live** · All changes saved | The website shows exactly what you see |
| **Live — unpublished changes** | The website shows the older version; press **Publish changes** to update it |
| **Draft** | Not on the website |
| **Archived** | Put away; not on the website and hidden from the normal list |
| You have unsaved changes | Press **Save draft** before leaving the page (the browser also warns you) |

---

## 1. Sign in

1. Go to `https://<your website>/admin`.
2. Enter your e-mail address and password, then press **Sign in**.
3. You arrive at the **Dashboard**.

- After 5 wrong passwords, signing in pauses for about 15 minutes. This protects your account.
- If you are away for 8 hours you are signed out automatically, and always after 24 hours.
- **Forgot your password?** There is no reset link, on purpose. Ask your technical contact; they
  can set a new one in a few minutes.
- To finish, use **Sign out** at the bottom of the menu, especially on a shared computer.

## 2. Update a service

1. In the menu choose **Services** and click the service's name.
2. Change what you need. The form is in sections:
   - **Basics:** name, short description, icon.
   - **Introduction:** the opening paragraphs.
   - **Scope of service:** exactly four items for the website's 2 × 2 grid.
   - **Who it is for**, **Benefits**, **Related services**, **Image** and **Search engines**.
3. Press **Save draft**.
4. Press **Preview draft** to check it (see §9).
5. Press **Publish changes**.

The web address of a service cannot change after it has been published, so existing links keep
working.

## 3. Add a consultant

1. **Consultants → New consultant.**
2. Fill in **Name**, **Designation** and **Initials**. The initials are shown when there is no
   photo.
3. Optionally add a **Biography**, **Qualifications**, **Professional memberships** and a
   **Portrait** (see §6).
4. **Only list qualifications, memberships and experience that have been verified.** The editor
   reminds you of this.
5. The **Internal note** is never shown on the website. Use it for reminders such as "certificate
   received 3 Dec".
6. Press **Save draft**, then **Publish** when ready. The consultant appears on the About page.

## 4. Change industry information

1. **Industries** → click the industry.
2. Edit the name, the short description (shown on the card), the detailed description, the icon,
   the related services (up to 8) and the image.
3. Press **Save draft**, then **Publish changes**. The Industries page updates straight away.

## 5. Create an article

1. **Knowledge Centre → New article.**
2. Enter a **Title**, then press **From title** to create the web address automatically.
3. Choose a **Category** and write a short **Excerpt** (shown on the article card).
4. Build the article body with **Add heading**, **Add paragraph** and **Add list**.
   - Inside text you can write `**bold**`, `*italic*` and links such as
     `[Inland Revenue](https://www.ird.gov.lk)` or `[our tax service](/services/tax-advisory)`.
   - Only `https://` and website links are accepted.
   - Use the arrows to reorder blocks and the bin to remove one.
5. Under **Authorship and review**:
   - name the **Professional reviewer**;
   - set the **Published date** and the **Reviewed date**;
   - optionally add official **References**.
6. Tick **"A qualified professional has reviewed this article and approved it for publication."**
7. Press **Save draft**, then **Publish**.

The article then appears in the Knowledge Centre, where visitors can find it with the search box.
If something required is missing, the editor lists it at the top, and each item links to the field
to fix.

## 6. Upload a photograph

**Option A — from the Media Library**
1. **Media Library**, then choose the file under **Image file**. JPEG, PNG or WebP, up to 10 MB.
2. Add **Alternative text**: one sentence describing the photo for people who cannot see it, for
   example "Two consultants reviewing accounts at a desk".
3. Press **Upload**.

**Option B — while editing**
1. In any **Image** section press **Choose from Media Library**.
2. Search, click a photo, or use **Upload and use** to add a new one on the spot.

Good to know:
- Location and camera details are removed from photos automatically. Very large photos are resized.
- A photo is only visible to the public once published content uses it.
- A photo that is in use cannot be deleted. Its detail page shows where it is used.

## 7. Update an FAQ

1. **FAQs.** Questions are grouped by where they appear: **General (homepage)** or a service page.
2. Click a question, then edit the **Question** and **Answer**.
   - The answer can include the office phone number or e-mail as placeholders, such as
     `{{ contact.telephone.display }}`, so they stay correct if the details change. Unknown
     placeholders are refused.
3. Press **Save draft**, then **Publish changes**.
4. To change the order within a group, use the arrows in the FAQ list. A new order applies at once.

## 8. Save a draft

Press **Save draft** at any time, even if the content is incomplete. It is stored safely, and
visitors cannot see it.

- If the item is already live, the website keeps showing the published version until you publish
  again.
- If the same item was changed in another tab in the meantime, you are told so instead of
  overwriting it. Reload the page to see the latest version.

## 9. Preview changes

1. Press **Save draft** first: the preview shows the last saved draft.
2. Press **Preview draft** at the top of the editor.
3. A new tab opens with the page exactly as visitors would see it, marked **"Preview of the saved
   draft. Visitors do not see this page."**
4. If something required is still missing, the preview lists it instead.

## 10. Publish changes

1. Press **Publish** (new items) or **Publish changes** (live items) in the Publication panel.
2. The website updates **immediately**. Open it with **View on website** to check.

Other buttons in the same panel:
- **Unpublish…** takes the item off the website but keeps it as a draft.
- **Archive…** puts it away completely. You can bring it back later.

Both ask you to confirm first.

## 11. Review recent activity

- The **Dashboard** shows the latest activity and anything that needs attention, such as saved
  changes not yet published or articles waiting for approval.
- **Activity Log** lists everything, newest first: sign-ins, edits, publications, uploads and
  restores.
  - Filter by **What happened**, **Content** and a date range, then press **Filter**.
  - Times are Sri Lanka time.
  - Entries cannot be edited or deleted.

If you see a sign-in you do not recognise, go to **My Account**, press **Sign out other sessions**
and change your password.

## 12. Restore previous content

1. Open the item and expand **Revision history** in the Publication panel. Each publication is
   listed; **"On the website"** marks the current one.
2. Next to an earlier version press **Restore this version…**, read the confirmation, then press
   **Restore**.
3. That version is published again **immediately**, as a new revision. Nothing in the history is
   lost, so you can undo a restore the same way.

Save or discard your unsaved changes first; restoring is disabled while the form has unsaved
edits.

---

## My Account

- **Display name:** shown in the header and in the Activity Log.
- **Password:** enter the current one, then the new one twice (at least 12 characters; a short
  sentence is easiest to remember). Other browsers are signed out; this one stays signed in.
- **Signed-in sessions:** where you are signed in. **Sign out other sessions** ends all the others.

## What the admin panel does not change

The site name, contact details, navigation, footer, homepage and About page wording, legal pages
and the existing photography are maintained by your developer. This keeps them consistent and
reviewed. Ask them for changes to those parts.
