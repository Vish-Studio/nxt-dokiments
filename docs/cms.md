# Website content (TinaCMS)

The public website (not the signed-in app) is edited with [TinaCMS](https://tina.io)
and its visual editor. The words live in JSON files in git; Tina edits those
files.

| Content | Files | Collection |
| --- | --- | --- |
| Pages (home, features, for students, for companies, templates) | `content/pages/*.json` | Pages |
| Privacy, terms, cookies | `content/legal/*.json` | Legal pages |
| Footer and newsletter wording | `content/site/settings.json` | Site settings |

A page is an ordered list of sections (`blocks`). Editors can reorder, add and
remove them. The section types are `tina/blocks.ts`; each is drawn by a
component through `BlockView`. Colours, icons, pictures and the layout stay in
code: components keep their old copy as a default and `src/lib/cms/merge.ts`
lays the CMS words over it, so an empty field never breaks the page.

The site does not call the CMS at run time. Routes import `content/**`
(`src/lib/cms/content.ts`), so a published edit is a commit and the live site is
as static and fast as before.

## Editing

- **Locally:** `npm run dev` (Node 24) starts Tina and Next.js. Open
  <http://localhost:3000/cms>, choose Pages, and edit. Click a section in the
  preview to open its fields; changes show as you type; Save writes the JSON.
- **On the live site:** needs a Tina Cloud project (below). Editors sign in at
  `/cms` on the site, edit, and Tina commits to the branch.

The editor is at `/cms` because `/admin` is the admin portal. The preview routes
(`/cms-preview/**`) are noindex, not linked anywhere, and answer 404 in
production unless `NEXT_PUBLIC_TINA_CLIENT_ID` is set.

## Setting up editing on the live site

1. Create a project at <https://app.tina.io> and connect this GitHub repository.
2. Add the project's client ID and read-only token to the hosting environment as
   `NEXT_PUBLIC_TINA_CLIENT_ID` and `TINA_TOKEN` (see `.env.example`).
3. Add the site's URL (and `http://localhost:3000`) as allowed sites in the
   project's settings.
4. Make sure the branch you edit on exists in GitHub (`TINA_BRANCH`, otherwise
   the host's branch).

`npm run build` (`scripts/build.mjs`) builds the editor against Tina Cloud when
both variables are set. Otherwise it builds in local mode (so CI needs no
account) and leaves the editor out, so `/cms` answers 404 on that deployment.

## Notes

- `tina/__generated__/` and `public/cms/` are build output and git-ignored;
  `npm run cms:generate` recreates the types CI and `tsc` need.
- The mobile section's text depends on `NEXT_PUBLIC_DOCUMENT_SHARING_ENABLED`, so
  its points and description are left empty in the content file and use the code
  default for whichever variant is on; fill them in to override both.
- The FAQ answer about document types uses `{documentTypes}` for the live count;
  the template strip title uses `{count}`.
- The header nav labels, the Features dropdown order (set by `featureList`) and
  the app screenshots are not editable here.

## How the preview connects

The editor loads the public site in a frame, but only `/cms-preview/**` reads
live Tina content. `EditorPreviewRedirect` (in `WebsitePage` and `LegalPage`)
swaps each marketing page for its preview route when it is inside the editor,
including after a link is clicked in the preview. A new CMS page must be added
to `src/lib/cms/editor-preview.ts`, or the editor shows no fields for it.
