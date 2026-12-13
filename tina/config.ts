import { defineConfig } from "tinacms";

import { collections } from "./collections";

/**
 * TinaCMS for the public website (not the signed-in app). Content lives in
 * `content/` as JSON and is committed to git; Tina edits those files.
 *
 * The editor is served at `/cms` (not `/admin`, which is the app's admin
 * portal). Set `NEXT_PUBLIC_TINA_CLIENT_ID` and `TINA_TOKEN` from a Tina Cloud
 * project to edit on the live site; without them, `npm run dev` edits locally.
 */
const branch =
  process.env.TINA_BRANCH ??
  process.env.VERCEL_GIT_COMMIT_REF ??
  process.env.GITHUB_BRANCH ??
  "dev";

export default defineConfig({
  branch,
  build: { outputFolder: "cms", publicFolder: "public" },
  clientId: process.env.NEXT_PUBLIC_TINA_CLIENT_ID,
  media: { tina: { mediaRoot: "uploads", publicFolder: "public" } },
  schema: { collections },
  token: process.env.TINA_TOKEN,
});
