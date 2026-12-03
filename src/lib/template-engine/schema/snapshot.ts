import { z } from "zod";

import { BrandingSnapshotSchema } from "./branding";
import { TemplateDefinitionSchema } from "./definition";
import { documentCategories } from "./document-type";
import { ThemeDefinitionSchema } from "./theme";
import { DocumentSettingsSchema } from "./values";

/**
 * Everything a document was made from, copied in full when it is created.
 *
 * A document renders only from its snapshot, never from the live catalog, so
 * a later edit, re-publish or retirement of its template cannot change a
 * finished (possibly signed) document.
 */
export const EngineSnapshotSchema = z.object({
  branding: BrandingSnapshotSchema.optional(),
  /** The catalog entry it was made from, such as `"modern-invoice"`. */
  catalogId: z.string().min(1).max(100),
  definition: TemplateDefinitionSchema,
  definitionId: z.string().min(1).max(48),
  description: z.string().max(300),
  /** The engine rules it renders with; see `version.ts`. */
  engineVersion: z.int().min(1),
  /** The template's name when the document was made. */
  name: z.string().min(1).max(120),
  settings: DocumentSettingsSchema.optional(),
  theme: ThemeDefinitionSchema,
  type: z.object({
    category: z.enum(documentCategories),
    id: z.string().min(1).max(48),
    name: z.string().min(1).max(60),
  }),
  /** The published version it was made from; `0` for a pre-engine document. */
  version: z.int().min(0),
});

/** Everything a document was made from. */
export type EngineSnapshot = z.infer<typeof EngineSnapshotSchema>;
