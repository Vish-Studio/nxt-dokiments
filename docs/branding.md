# Company logos

Users add their company logo once, and documents they create show it. This
page covers how logos are stored, checked and served, and how documents keep
and draw them. It is behind `NEXT_PUBLIC_BRANDING_ENABLED` (off unless exactly
`"true"`, inlined at build time).

## Data model

| Where | What |
| --- | --- |
| Vercel Blob (private) `branding/{uid}/{fileId}.{ext}` | The logo file, kept by `src/lib/blob/server-blob.ts`. `fileId` is 16 random bytes in base64url (22 characters); `ext` is `png`, `jpg` or `webp`, taken from the file's own bytes |
| Firestore `users/{uid}/branding/profile` | The account's branding record: `logo` (the logo new documents get), `logoFile` (file name, size and upload date, shown in Settings only), `uploads` (the upload count for the current hour) and `updatedAt` |

`logo` has the shape of `BrandingLogo` in `src/lib/template-engine/schema/branding.ts`:
`contentType`, `width` and `height` in pixels, the blob `path`, and the
same-origin `url`. The `url` is always derived from the path
(`logoUrlFor` in `src/lib/branding/logo-paths.ts`); it is stored because the
published schema has it, and the rules check the two agree.

**Files never change.** Every upload is a new object; the store never overwrites
an existing path, and the app never deletes one. Replacing a logo records the new file, and
removing it clears `logo` from the record; neither touches an existing file,
so a document that shows a logo can never lose it. Every replace therefore
leaves the old file behind, and files that no document or record uses any
more are never cleaned up: knowing a file is unused would mean reading every
document. An account may upload **20 logos an hour** (the route answers `429`
after that), which keeps that growth bounded.

**1 MB means 1,048,576 bytes** everywhere: the checker, the upload route and the
messages users see.

## Checking a file

`src/lib/branding/logo-file.ts` reads a file's real type and pixel size from
its bytes (PNG header, JPEG frame header with its EXIF orientation, WebP's
lossy, lossless and extended headers) and refuses, in this order:

| Refusal | When | Status from the upload route |
| --- | --- | --- |
| `tooLarge` | Over 1 MB | `413` |
| `svg` | An SVG (it can carry script) | `415` |
| `type` | Another recognised type (GIF, PDF, HEIC, AVIF, BMP, TIFF) or none | `415` |
| `tooManyPixels` | A side over 2,000 px | `422` |
| `unreadable` | Looks like an image but its header can't be read | `422` |

The same module runs in the browser before anything is sent and in the
upload route, so both refuse the same files, with the words from
`src/lib/branding/logo-refusal.ts`. The declared type and the file name are
never trusted. Image metadata (for example EXIF) is kept as uploaded, an
accepted trade-off for now: a logo exported from a design tool rarely carries
anything personal, but a photo taken on a phone can include its location.

## Routes

| Method | Path | Behaviour |
| --- | --- | --- |
| `GET` | `/api/branding` | The signed-in user's branding (`{ branding }`). `404` while the flag is off |
| `PUT` | `/api/branding/logo` | `multipart/form-data` with one `file`. Checks it, stores it under a new random name, then records it. `200 { branding }`; refusals answer `{ error, refusal }` with the statuses above; `400` without a file; `429` after 20 uploads in the hour; `503` without a blob store for the environment |
| `DELETE` | `/api/branding/logo` | Clears the logo; idempotent; never deletes a file. `200 { branding }` |
| `GET` | `/logos/{uid}/{fileId}.{ext}` | Serves a stored logo (see below) |

The upload stores the file before recording it, so a failed upload leaves the
previous logo in place; a failed record write after a successful upload only
leaves an unused file behind.

## Serving logos

`/logos/...` (`src/app/logos/[uid]/[file]/route.ts`) serves logos from this
site so documents, shared copies and the PDF export, which can only capture
same-origin images, all show them.

- **No session, and no flag check.** A logo is printed on the documents its
  owner sends to clients, so anyone holding one of those documents may load
  it; its random file name is what keeps it private, as an invite token does.
  Documents keep their logo when the flag is off.
- **Outside `/api`.** The URL is frozen into documents, and `/api/*` can be
  forwarded to the Java API (`docs/java-api.md`); a logo's URL must keep
  working whichever backend serves `/api`. The proxy (`src/proxy.ts`) skips
  `/logos` too.
- **Cached for a year** (`immutable`), because files never change. The type
  comes from the extension, never from the store, with `nosniff` and a
  `default-src 'none'` content security policy.
- A malformed path is `404` without asking the store; a missing file is `404`;
  the store being unreachable is `503`.

## Rules

- Logo files are not covered by any security rules. The upload route enforces
  the owner's own folder (from the session), at most 1 MB, an accepted type
  read from the bytes, a new random name each time, and no overwrite.
- `firestore.rules`: `users/{uid}/branding/profile` is the owner's only, with
  only `logo`, `logoFile`, `uploads` and `updatedAt`; `validLogo` checks the
  logo points into the owner's own blob folder and that its URL matches its
  path. There is no delete.
- `firestore.rules`, documents: see [Logos on documents](#logos-on-documents).

Tests: `tests/firestore-rules/branding.rules.test.ts` and
`tests/firestore-rules/documents.rules.test.ts`, plus the logo cases in the
sharing and invite rules tests, run by `npm run test:rules`.

## Logos on documents

A document keeps the logo it was created with, as `branding: { logo }` (the
`DocumentBranding` type, the same logo shape as above). Replacing or removing
the account's logo never changes a document that already exists.

- **New documents.** `POST /api/documents` reads the account's branding record
  and freezes its logo onto the document, while the flag is on. The logo never
  comes from the request. With no logo, or with the flag off, the document has
  no `branding` field at all, exactly like documents made before logos
  existed. A failed branding read fails the create (`500`), so a document is
  never made silently without its logo.
- **Show or hide.** A document also has `showLogo` (absent means shown). The
  editor's "Show my logo" switch (`LogoVisibilityToggle`, only when the
  document has a logo) sets it, on a new draft, an existing document or a
  duplicate, and it can change at any time. Hiding never removes `branding`, so
  the logo can come back. Only `false` is ever stored on create and duplicate;
  `PATCH /api/documents/:id` also accepts `showLogo`. `visibleLogo`
  (`src/lib/branding/visible-logo.ts`) decides what is drawn, in the editor,
  previews, PDF export and shared copies. Shared copies and invites copy
  `showLogo` at share time, so a change after sharing reaches recipients on
  the next re-share. Rules: `showLogo` must be a boolean; unlike `branding`
  it stays editable.
- **Duplicates** copy their source's `branding`, not the account's current
  logo, whether or not the flag is on.
- **Shared copies and invites** carry the source document's `branding`
  (`sharedDocuments` and `sharedInvites`), so a recipient sees the logo the
  sender's document has. The public invite preview never returns it.
- **Immutable.** The rules accept `branding` only on create, only as exactly
  one logo from the owner's own folder (`validDocumentBranding`), and refuse
  any later write that adds, changes or removes it, on documents and on
  shared copies. Recipients can't touch it. A re-share rewrites the whole
  copy, so it writes the same `branding` again.
- **Flag off.** Nothing new is frozen and nothing fetches the branding record,
  but documents that already have a logo still draw it; `/logos` ignores the
  flag.
- **A malformed stored logo** (one that fails the logo schema) is dropped when
  the document is read, so it is never drawn. For a shared copy, the next
  re-share would then write no `branding` and the rules refuse it: loud, not
  silent. Nothing writes such a logo.

**Rolling back.** Once a shared copy with `branding` exists, removing
`branding` from `sharedDocumentKeys()` would make every re-share of it fail.
Turn the flag off instead of reverting the rules.

### Drawing it

`DocumentLogo` (`src/components/commons/document-logo/`) is the only element
that draws a logo. Both renderers place it at the far right of the header:

- **Standard documents:** the header becomes a row, the eyebrow and title in a
  `min-w-0 flex-1` column (a long title wraps instead of running under the
  logo), the logo beside it. The logo box is never taller than the text, so
  the header never grows.
- **CVs:** far right on the name's row from `sm` up and in print; on phones
  and in compact previews it gets its own row above the avatar and name.
- **Print** (the 794 px PDF node) uses only unprefixed classes, because
  breakpoints follow the viewport, not the node: a PDF exported on a phone
  still gets the desktop layout.
- **Without a logo** the header markup is exactly what it was before:
  `template-document.test.ts` locks the standard and CV headers against it,
  and the parity test proves both renderers draw headers, with and without a
  logo, the same.
- The image keeps its own ratio and only scales down. It is drawn as
  uploaded, with softly rounded corners (`rounded-md`) and no plate, border or
  filter, on every style (dark logos stay
  dark on Modern's black band).
- **Alt text** is the sender's name plus " logo" (`documentLogoAlt`: `fromName`,
  then `partyOne`, or `fullName` on a CV), else "Company logo".
- A source that isn't a `/logos/...` URL or an inline PNG, JPEG or WebP is
  never drawn, and an image that fails to load disappears, leaving the header
  as it is without a logo.

Templates never have a logo: only pass `logo` to `TemplateDocument`,
`TemplateThumbnail` and `TemplatePreviewDialog` for the user's own documents.
The editor previews a new draft with the account's current logo
(`useBrandingQuery`, fetched only while the flag is on), an existing document
with its own, and a duplicate with its source's (`editorLogo`). The server's
choice at create time is what the document keeps.

### PDF export

html-to-image fetches every `<img>` it captures, and one failed fetch fails
the whole export. So `DocumentExportDialog` first turns the logo into an
inline `data:` URL (`inlineImage` in `src/lib/pdf/inline-image.ts`: same-origin
`/logos/` only, PNG, JPEG or WebP responses only, and it must decode), and
captures only once that has settled. If it fails, the PDF is made **without
the logo** and `logo_inline_failed` is tracked (with no URL); the export never
fails because of the logo. `generateDocumentPdf` waits for every image to
decode before it measures the page.

## Settings: the Logo card

Settings > Branding (second, after My profile; absent while the flag is off)
holds one card, `LogoCard` (`src/components/dashboard/logo-card/`), driven by
`BrandingSettings` (`src/components/dashboard/branding-settings/`).

| State | What shows |
| --- | --- |
| Loading | A skeleton shaped like the has-logo layout, and a screen-reader status "Loading your logo…" |
| Empty | A dashed drop zone with **Upload logo** (the drop is a desktop extra) and the accepted files line |
| Uploading | The file name, a progress bar and a disabled "Uploading… 60%" |
| Has logo | Light and dark ("Modern") header previews at the size the logo has on a document on this screen, the file facts ("770 × 300 px · 20 KB · added 29/11/26"), **Replace logo** and **Remove** |
| Replacing | The old previews dimmed with a progress bar, the new file name, both buttons disabled |
| Remove | A `ConfirmDialog` ("Remove your logo?"), "Removing…" while it runs |

- A picked or dropped file is checked in the browser first (`checkLogoFile`),
  so a refused file shows its alert at once and nothing is sent. The server
  runs the same checks.
- Successes are toasts: "Logo saved. New documents will show it.", "Logo
  replaced. New documents will show the new one.", "Logo removed."
- Refusals and failures are one inline `LogoAlert` under the drop zone or the
  previews (words in `src/lib/branding/logo-refusal.ts`). A failed upload,
  remove or load offers **Try again**, which repeats the same request (the
  same file for an upload). Picking another file clears the alert. Too many
  uploads in an hour (`429`) gets its own alert.
- The help note under the card says, in every state, that only documents
  created from now on get the logo.
- `logoCardState` (`src/lib/branding/logo-card-state.ts`) works out what the
  card shows from the query and mutations; it is never stored.
- Uploads go through `apiUpload` (`src/lib/http/api-upload.ts`), which uses
  `XMLHttpRequest` to report progress, with the same CSRF handling as
  `apiFetch`. Hooks: `useBrandingQuery`, `useUploadLogoMutation` (with
  `progress`) and `useRemoveLogoMutation` in `src/hooks/queries/use-branding.ts`.

## Taking a logo down

The app never deletes a logo file, and `/logos` responses are cached
for a year. To remove one (for example an abusive image), delete the blob
in the Vercel dashboard (Storage, the environment's store, `branding/{uid}/`), clear the account's
`users/{uid}/branding/profile` record if it still points at it, then purge
Vercel's cache for that `/logos/...` URL. Documents that showed it will render
without a logo.

## Configuration and deploying

- Two private Vercel Blob stores, connected to the project with different
  variable names so each environment reads only its own (server only):
  `BLOB_READ_WRITE_TOKEN` for Production and
  `STAGING_BLOB_READ_WRITE_TOKEN` for Preview. `resolveBlobBackend` in
  `src/lib/blob/config.ts` picks one from `VERCEL_ENV`. A deployment missing
  its token answers `503` on upload, and `/logos` answers `404`.
- **Local development** needs no token: outside Vercel, files are written to
  `.local-blobs/` (git-ignored), and the tokens are ignored there so local
  uploads can never reach a real store. A production build outside Vercel
  has no backend. Delete the folder to reset it.
- `NEXT_PUBLIC_BRANDING_ENABLED`, see the top of this page.
- Deploy the Firestore rules.
- **Deploy the Firestore rules before turning `NEXT_PUBLIC_BRANDING_ENABLED`
  on.** The earlier rules refuse a shared copy or invite that carries
  `branding`, so sharing a document with a logo would fail until they are
  live.
