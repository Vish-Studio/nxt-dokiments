// For more info, see https://github.com/storybookjs/eslint-plugin-storybook#configuration-flat-config-format
import storybook from "eslint-plugin-storybook";

import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import { defineConfig, globalIgnores } from "eslint/config";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    ".scratch-seed/**",
    "storybook-static/**",
    "next-env.d.ts",
    "tina/__generated__/**",
    "public/cms/**",
  ]),
  ...storybook.configs["flat/recommended"],
  // The templating engine core is pure and shared by the browser, the server
  // and the seed scripts, so it may import only zod and its own files, by
  // relative path (tsc does not rewrite `@/` paths for the scripts). Its tests
  // may compare against app modules.
  {
    files: ["src/lib/template-engine/**/*.ts"],
    ignores: ["src/lib/template-engine/**/*.test.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "^(?!zod$|\\.{1,2}/)",
              message:
                "The template engine core may import only zod and its own files by relative path.",
            },
          ],
        },
      ],
    },
  },
  // The renderer draws resolved documents only: no data fetching or app state.
  {
    files: ["src/components/commons/document-renderer/**/*.{ts,tsx}"],
    ignores: ["src/components/commons/document-renderer/**/*.test.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "@/stores/*",
                "@/hooks/*",
                "@/lib/firebase/*",
                "@/lib/api/*",
              ],
              message:
                "The document renderer only draws a resolved document; pass data in as props.",
            },
          ],
        },
      ],
    },
  },
]);

export default eslintConfig;
