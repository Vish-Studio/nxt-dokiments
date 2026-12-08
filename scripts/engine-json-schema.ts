/**
 * Writes the templating engine's JSON Schema files to `schemas/`.
 *
 * The zod schemas in `src/lib/template-engine/schema/` are the source of
 * truth; these files are the contract another service (for example the Java
 * API) can validate definitions, themes, branding and snapshots against
 * without running TypeScript. CI runs this and fails when the committed
 * files differ, so they never drift.
 *
 * Compiled by `npm run engine:json-schema` with `tsconfig.seed.json`, then
 * run with plain `node`; not meant to be run directly.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import { z } from "zod";

import { BrandingSchema } from "../src/lib/template-engine/schema/branding";
import { TemplateDefinitionSchema } from "../src/lib/template-engine/schema/definition";
import { EngineSnapshotSchema } from "../src/lib/template-engine/schema/snapshot";
import { ThemeDefinitionSchema } from "../src/lib/template-engine/schema/theme";

const outputs = {
  "branding.schema.json": BrandingSchema,
  "snapshot.schema.json": EngineSnapshotSchema,
  "template-definition.schema.json": TemplateDefinitionSchema,
  "theme.schema.json": ThemeDefinitionSchema,
};

const directory = path.join(process.cwd(), "schemas");

mkdirSync(directory, { recursive: true });

for (const [file, schema] of Object.entries(outputs)) {
  writeFileSync(
    path.join(directory, file),
    `${JSON.stringify(z.toJSONSchema(schema), null, 2)}\n`,
  );
  console.log(`  schemas/${file}`);
}
