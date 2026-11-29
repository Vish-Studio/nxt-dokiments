# Company logos

Users add their company logo once, and documents they create show it. This
page covers how logos are stored, checked and served. It is behind
`NEXT_PUBLIC_BRANDING_ENABLED` (off unless exactly `"true"`, inlined at build
time).

## Data model

| Where | What |
| --- | --- |
| Cloud Storage `branding/{uid}/{fileId}.{ext}` | The logo file. `fileId` is 16 random bytes in base64url (22 characters); `ext` is `png`, `jpg` or `webp`, taken from the file's own bytes |
| Firestore `users/{uid}/branding/profile` | The account's branding record: `logo` (the logo new documents get), `logoFile` (file name, size and upload date, shown in Settings only), `uploads` (the upload count for the current hour) and `updatedAt` |

`logo` has the shape of `BrandingLogo` in `src/lib/template-engine/schema/branding.ts`:
`contentType`, `width` and `height` in pixels, the Storage `path`, and the
same-origin `url`. The `url` is always derived from the path
(`logoUrlFor` in `src/lib/branding/logo-paths.ts`); it is stored because the
published schema has it, and the rules check the two agree.

**Files never change.** Every upload is a new object; the Storage rules refuse
overwriting or deleting one. Replacing a logo records the new file, and
removing it clears `logo` from the record; neither touches an existing file,
so a document that shows a logo can never lose it. Every replace therefore
leaves the old file behind, and files that no document or record uses any
more are never cleaned up: knowing a file is unused would mean reading every
document. An account may upload **20 logos an hour** (the route answers `429`
after that), which keeps that growth bounded.

**1 MB means 1,048,576 bytes** everywhere: the checker, the upload route, the
Storage rules and the messages users see.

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
| `PUT` | `/api/branding/logo` | `multipart/form-data` with one `file`. Checks it, stores it under a new random name, then records it. `200 { branding }`; refusals answer `{ error, refusal }` with the statuses above; `400` without a file; `403` when the Storage rules refuse it; `429` after 20 uploads in the hour; `503` without a Storage bucket |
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
  comes from the extension, never from Storage, with `nosniff` and a
  `default-src 'none'` content security policy.
- A malformed path is `404` without asking Storage; a missing file is `404`;
  Storage being unreachable is `503`.

## Rules

- `storage.rules`: anyone may read a logo by its exact path; nobody may list a
  folder; only the owner may create a file in their own folder, at most 1 MB,
  with a 22-character ID and an accepted type that matches the extension; no
  update or delete. `resource == null` on create is what refuses overwriting.
- `firestore.rules`: `users/{uid}/branding/profile` is the owner's only, with
  only `logo`, `logoFile` and `updatedAt`; `validLogo` checks the logo points
  into the owner's own Storage folder and that its URL matches its path. There
  is no delete.

Tests: `tests/storage-rules/branding.rules.test.ts` and
`tests/firestore-rules/branding.rules.test.ts`, run by `npm run test:rules`.

## Taking a logo down

The rules let nobody delete a logo file, and `/logos` responses are cached
for a year. To remove one (for example an abusive image), delete the object
in the Firebase console (Storage, `branding/{uid}/`), clear the account's
`users/{uid}/branding/profile` record if it still points at it, then purge
Vercel's cache for that `/logos/...` URL. Documents that showed it will render
without a logo.

## Configuration and deploying

- `FIREBASE_STORAGE_BUCKET` (server only), for example
  `my-project.firebasestorage.app`. Unset, uploads answer `503` and documents
  render without logos. Cloud Storage has to be enabled on the Firebase
  project first; check in the console which plan that needs.
- `NEXT_PUBLIC_BRANDING_ENABLED`, see the top of this page.
- Deploy the Storage rules with `firebase deploy --only storage`, as well as
  the Firestore rules.
