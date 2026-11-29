import { z } from "zod";

import { blockIdPattern } from "../ids";
import { LayoutSchema } from "./block";
import { FieldDefinitionSchema, FieldKeySchema } from "./field";
import { DocumentValuesSchema } from "./values";

/** The icons a form section can show, mapped to Phosphor icons by the app. */
export const formSectionIcons = [
  "about",
  "additional",
  "certificates",
  "content",
  "details",
  "education",
  "experience",
  "from",
  "languages",
  "payment",
  "personal",
  "signatures",
  "skills",
  "to",
] as const;

/** One of the {@link formSectionIcons}. */
export type FormSectionIcon = (typeof formSectionIcons)[number];

/** One accordion section of the editor form. */
export const FormSectionSchema = z.object({
  fields: z.array(FieldKeySchema).max(100),
  icon: z.enum(formSectionIcons),
  id: z.string().regex(blockIdPattern),
  /**
   * Labels to show in the form instead of the fields' own, by key. Display
   * only: the document keeps the field's label (for example the form says
   * "Client name" where the document says "To").
   */
  labels: z.record(FieldKeySchema, z.string().min(1).max(80)).optional(),
  title: z.string().min(1).max(60),
});

/**
 * Everything about one design of one document type: its fields, page
 * layout, form and sample values.
 *
 * Cross-references (a block naming a field, a role used twice) are checked
 * by `validateDefinition`, not here, so the schema stays convertible to JSON
 * Schema.
 */
export const TemplateDefinitionSchema = z.object({
  fields: z.array(FieldDefinitionSchema).min(1).max(100),
  /**
   * Explicit form sections. When absent, the form is derived from roles and
   * field types (`form.ts`).
   */
  form: z.array(FormSectionSchema).max(20).optional(),
  layout: LayoutSchema,
  /** Values used for previews and thumbnails. */
  sampleValues: DocumentValuesSchema,
  schemaVersion: z.literal(1),
});

/** One section of the editor form. */
export type FormSection = z.infer<typeof FormSectionSchema>;
/** One design of one document type. */
export type TemplateDefinition = z.infer<typeof TemplateDefinitionSchema>;
