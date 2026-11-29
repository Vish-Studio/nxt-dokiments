import { z } from "zod";

import { fieldKeyPattern } from "../ids";
import { roles } from "../roles";

/** A field key: camelCase, unique within its definition. */
export const FieldKeySchema = z.string().regex(fieldKeyPattern);

const FieldBaseSchema = z.object({
  /** Shown under the input in the form. */
  help: z.string().max(200).optional(),
  key: FieldKeySchema,
  label: z.string().min(1).max(80),
  /** Muted hint in the form and in the editor preview. */
  placeholder: z.string().max(200).optional(),
  /**
   * Whether an empty value is worth a warning on save and the yellow "not
   * filled in" highlight. It never blocks a save. Defaults to false.
   */
  required: z.boolean().optional(),
  /** What the field means; see `roles.ts`. */
  role: z.enum(roles).optional(),
});

/** A sub-field of a `list` field, one cell of each list row. */
export const ListItemFieldSchema = z.object({
  key: FieldKeySchema,
  label: z.string().min(1).max(80),
  placeholder: z.string().max(200).optional(),
  /**
   * - `text`: a one-line value.
   * - `multiline`: a value that keeps its line breaks.
   * - `level`: a 0 to 100 level, shown as a bar (skills, languages).
   */
  type: z.enum(["level", "multiline", "text"]),
});

/** One field of a template definition. The `type` decides its value shape. */
export const FieldDefinitionSchema = z.discriminatedUnion("type", [
  FieldBaseSchema.extend({
    type: z.literal("text"),
    /** Default 500, never above 20,000. */
    maxLength: z.int().min(1).max(20_000).optional(),
  }),
  FieldBaseSchema.extend({
    /**
     * - `plain`: line breaks kept, nothing else (the default).
     * - `markdown`: the small Markdown subset in `markdown.ts`.
     */
    format: z.enum(["markdown", "plain"]).optional(),
    /** Default 20,000. */
    maxLength: z.int().min(1).max(20_000).optional(),
    type: z.literal("multiline"),
  }),
  FieldBaseSchema.extend({ type: z.literal("date") }),
  FieldBaseSchema.extend({
    max: z.number().optional(),
    min: z.number().optional(),
    step: z.number().positive().optional(),
    type: z.literal("number"),
  }),
  FieldBaseSchema.extend({
    /** A compute expression (`compute.ts`), evaluated only in the editor. */
    compute: z.string().min(1).max(200).optional(),
    /** Whether the author may type over a computed value. Default false. */
    overridable: z.boolean().optional(),
    type: z.literal("money"),
  }),
  FieldBaseSchema.extend({ type: z.literal("email") }),
  FieldBaseSchema.extend({ type: z.literal("phone") }),
  FieldBaseSchema.extend({
    options: z
      .array(
        z.object({
          label: z.string().min(1).max(80),
          value: z.string().max(80),
        }),
      )
      .min(1)
      .max(50),
    type: z.literal("select"),
  }),
  FieldBaseSchema.extend({
    /** Default 200. */
    maxRows: z.int().min(1).max(200).optional(),
    type: z.literal("lineItems"),
  }),
  FieldBaseSchema.extend({
    /** The "Add" button's label in the form, such as "Add experience". */
    addLabel: z.string().min(1).max(60),
    /**
     * The row a new entry starts as, and the cells a legacy plain-text value
     * is spread over (for example a skill level of `"70"`).
     */
    defaultItem: z.record(FieldKeySchema, z.string().max(2_000)),
    itemFields: z.array(ListItemFieldSchema).min(1).max(10),
    /** What one row is called, such as "Experience". */
    itemLabel: z.string().min(1).max(60),
    /** Default 50. */
    maxItems: z.int().min(1).max(50).optional(),
    /**
     * The item field that titles a row in summaries and receives a legacy
     * plain-text value.
     */
    primaryKey: FieldKeySchema,
    type: z.literal("list"),
  }),
  FieldBaseSchema.extend({
    /** Who signs: the author (`sender`) or the person it is shared with. */
    party: z.enum(["recipient", "sender"]),
    type: z.literal("signature"),
  }),
]);

/** One field of a template definition. */
export type FieldDefinition = z.infer<typeof FieldDefinitionSchema>;

/** A sub-field of a `list` field. */
export type ListItemField = z.infer<typeof ListItemFieldSchema>;

/** A field definition of one given type. */
export type FieldOfType<TType extends FieldDefinition["type"]> = Extract<
  FieldDefinition,
  { type: TType }
>;
