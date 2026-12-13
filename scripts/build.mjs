// Builds the site: the TinaCMS editor first, then Next.js.
//
// With a Tina Cloud project (NEXT_PUBLIC_TINA_CLIENT_ID and TINA_TOKEN set) the
// editor is built against it, so editors can sign in at /cms on the live site.
// Without one (CI, a fresh clone) it is built in local mode, which needs no
// account; the website itself reads the committed `content/**` files either way.
// That local editor only talks to a server on localhost, so it is removed again
// rather than published at /cms.
import { spawnSync } from "node:child_process";
import { rmSync } from "node:fs";

const run = (command, args) => {
  const result = spawnSync(command, args, { shell: false, stdio: "inherit" });

  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
};

const hasTinaCloud = Boolean(
  process.env.NEXT_PUBLIC_TINA_CLIENT_ID && process.env.TINA_TOKEN,
);

run("npx", [
  "--no-install",
  "tinacms",
  "build",
  ...(hasTinaCloud
    ? []
    : ["--local", "--skip-cloud-checks", "--skip-indexing"]),
]);

if (!hasTinaCloud) {
  rmSync("public/cms", { force: true, recursive: true });
}

run("npx", ["--no-install", "next", "build"]);
