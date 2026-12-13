// Builds the site: the TinaCMS editor first, then Next.js.
//
// With a Tina Cloud project (NEXT_PUBLIC_TINA_CLIENT_ID and TINA_TOKEN set) the
// editor is built against it, so editors can sign in at /cms on the live site.
// Without one (CI, a fresh clone) it is built in local mode, which needs no
// account; the website itself reads the committed `content/**` files either way.
import { spawnSync } from "node:child_process";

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
run("npx", ["--no-install", "next", "build"]);
