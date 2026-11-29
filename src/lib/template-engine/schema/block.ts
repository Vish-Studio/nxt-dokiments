import { z } from "zod";

import { blockIdPattern } from "../ids";
import { FieldKeySchema } from "./field";

const BlockIdSchema = z.string().regex(blockIdPattern);

/**
 * Hides a block outside the editor preview.
 *
 * - `filled`: only when the named field has a value.
 * - `equals`: only when the named field has exactly this value.
 */
const VisibleWhenSchema = z.union([
  z.object({ filled: FieldKeySchema }),
  z.object({
    equals: z.object({ field: FieldKeySchema, value: z.string().max(80) }),
  }),
]);

const blockBase = {
  id: BlockIdSchema,
  /** PDF only: never split this block across pages. */
  keepTogether: z.boolean().optional(),
  visibleWhen: VisibleWhenSchema.optional(),
};

/**
 * Where a label comes from.
 *
 * - `typeName`: the document type's name ("Invoice").
 * - `templateName`: the template's own name ("Standard Invoice").
 * - `{ text }`: fixed text.
 */
const NameSourceSchema = z.union([
  z.literal("templateName"),
  z.literal("typeName"),
  z.object({ text: z.string().min(1).max(120) }),
]);

/** The header band of the standard frame. */
export const HeaderBlockSchema = z.object({
  ...blockBase,
  eyebrow: NameSourceSchema,
  /**
   * Shows the document's frozen logo, when it has one, on the `align` side
   * of the header: `end` is the far right.
   */
  logo: z.object({ align: z.enum(["end", "start"]) }).optional(),
  /** Shown when the title field is empty or absent. */
  titleFallback: NameSourceSchema,
  /** A text field whose trimmed value is the title. */
  titleField: FieldKeySchema.optional(),
  type: z.literal("header"),
});

/** The profile header of the sidebar frame (the CV's). */
export const ProfileHeaderBlockSchema = z.object({
  ...blockBase,
  /** Contact rows in order; only filled ones are shown. */
  contactFields: z.array(FieldKeySchema).max(6),
  jobTitleField: FieldKeySchema,
  jobTitlePlaceholder: z.string().max(80),
  /**
   * Shows the document's logo, when it has one, at the far right of the
   * header; the avatar placeholder stays on the left.
   */
  logo: z.object({ align: z.enum(["end"]) }).optional(),
  nameField: FieldKeySchema,
  namePlaceholder: z.string().max(80),
  type: z.literal("profileHeader"),
});

const PartiesBlockSchema = z.object({
  ...blockBase,
  /**
   * One to four columns, two per row. Its first listed field is the bold
   * line; every field it lists must exist in the definition.
   */
  columns: z
    .array(
      z.object({
        fields: z.array(FieldKeySchema).min(1).max(10),
        label: z.string().min(1).max(60),
      }),
    )
    .min(1)
    .max(4),
  type: z.literal("parties"),
});

const FieldGridBlockSchema = z.object({
  ...blockBase,
  fields: z.array(FieldKeySchema).max(40),
  type: z.literal("fieldGrid"),
});

const FieldBlockSchema = z.object({
  ...blockBase,
  field: FieldKeySchema,
  /**
   * - `label` (the default): the field's label.
   * - `hidden`: the label, visually hidden but kept for screen readers.
   * - `{ text }`: fixed heading text.
   */
  heading: z
    .union([
      z.literal("hidden"),
      z.literal("label"),
      z.object({ text: z.string().min(1).max(120) }),
    ])
    .optional(),
  type: z.literal("field"),
});

const TextBlockSchema = z.object({
  ...blockBase,
  heading: z.string().min(1).max(120).optional(),
  /** Fixed copy; `{{key}}` is replaced by that field's plain text. */
  text: z.string().min(1).max(5_000),
  type: z.literal("text"),
});

const LineItemsBlockSchema = z.object({
  ...blockBase,
  /**
   * - `table`: description, quantity, unit price and amount columns.
   * - `lines`: the value's lines as a plain list.
   */
  display: z.enum(["lines", "table"]),
  field: FieldKeySchema,
  /** Default "Items". */
  heading: z.string().min(1).max(120).optional(),
  type: z.literal("lineItems"),
});

const TotalsBlockSchema = z.object({
  ...blockBase,
  rows: z
    .array(z.object({ field: FieldKeySchema }))
    .min(1)
    .max(10),
  type: z.literal("totals"),
});

const AboutBlockSchema = z.object({
  ...blockBase,
  field: FieldKeySchema,
  heading: z.string().min(1).max(120),
  /** Shown whenever the field is empty, in the preview and on the page. */
  placeholder: z.string().max(200),
  type: z.literal("about"),
});

const TimelineBlockSchema = z.object({
  ...blockBase,
  /** Show the block (with `emptyText`) even when the list has no entries. */
  alwaysShow: z.boolean(),
  descriptionKey: FieldKeySchema.optional(),
  /** Shown in place of the entries when the list is empty and `alwaysShow` is on. */
  emptyText: z.string().max(200).optional(),
  /** A list field. */
  field: FieldKeySchema,
  heading: z.string().min(1).max(120),
  /** A text field whose value, when filled, replaces the heading. */
  headingField: FieldKeySchema.optional(),
  periodKey: FieldKeySchema.optional(),
  subtitleKey: FieldKeySchema.optional(),
  /** Shown when an entry's title cell is empty. */
  titleFallback: z.string().min(1).max(80),
  titleKey: FieldKeySchema,
  type: z.literal("timeline"),
});

const MetersBlockSchema = z.object({
  ...blockBase,
  field: FieldKeySchema,
  heading: z.string().min(1).max(120),
  levelKey: FieldKeySchema,
  nameKey: FieldKeySchema,
  type: z.literal("meters"),
});

const SkillsBlockSchema = z.object({
  ...blockBase,
  /** A select field: the value `"list"` shows chips, anything else bars. */
  displayField: FieldKeySchema,
  field: FieldKeySchema,
  heading: z.string().min(1).max(120),
  levelKey: FieldKeySchema,
  nameKey: FieldKeySchema,
  type: z.literal("skills"),
});

const DividerBlockSchema = z.object({
  ...blockBase,
  type: z.literal("divider"),
});

const SpacerBlockSchema = z.object({
  ...blockBase,
  size: z.enum(["lg", "md", "sm"]),
  type: z.literal("spacer"),
});

const PageBreakBlockSchema = z.object({
  ...blockBase,
  type: z.literal("pageBreak"),
});

/** Every block that can sit inside a column of a `columns` block. */
const ColumnChildBlockSchema = z.discriminatedUnion("type", [
  DividerBlockSchema,
  FieldBlockSchema,
  FieldGridBlockSchema,
  LineItemsBlockSchema,
  PageBreakBlockSchema,
  PartiesBlockSchema,
  SpacerBlockSchema,
  TextBlockSchema,
  TotalsBlockSchema,
]);

/**
 * Two columns side by side from `sm` up, stacked on phones.
 *
 * Each column is an object holding its blocks, not a bare array, because
 * Firestore cannot store an array of arrays. Columns are one level deep: a
 * column cannot hold another `columns` block.
 */
const ColumnsBlockSchema = z.object({
  ...blockBase,
  columns: z
    .array(z.object({ blocks: z.array(ColumnChildBlockSchema).max(60) }))
    .length(2),
  ratio: z.enum(["1:1", "1:2", "2:1"]),
  type: z.literal("columns"),
});

/** A block in the standard frame's body. */
export const BodyBlockSchema = z.discriminatedUnion("type", [
  ColumnsBlockSchema,
  DividerBlockSchema,
  FieldBlockSchema,
  FieldGridBlockSchema,
  LineItemsBlockSchema,
  PageBreakBlockSchema,
  PartiesBlockSchema,
  SpacerBlockSchema,
  TextBlockSchema,
  TotalsBlockSchema,
]);

/** A block in the sidebar frame's main column or aside. */
export const SidebarBlockSchema = z.discriminatedUnion("type", [
  AboutBlockSchema,
  DividerBlockSchema,
  FieldBlockSchema,
  MetersBlockSchema,
  PageBreakBlockSchema,
  SkillsBlockSchema,
  SpacerBlockSchema,
  TextBlockSchema,
  TimelineBlockSchema,
]);

/**
 * The page layout: a frame and the blocks in its slots.
 *
 * - `standard`: a header band, then one body (business documents).
 * - `sidebar`: a profile header, then a main column and an aside (the CV).
 */
export const LayoutSchema = z.discriminatedUnion("frame", [
  z.object({
    body: z.array(BodyBlockSchema).max(60),
    frame: z.literal("standard"),
    header: HeaderBlockSchema,
  }),
  z.object({
    aside: z.array(SidebarBlockSchema).max(60),
    frame: z.literal("sidebar"),
    header: ProfileHeaderBlockSchema,
    main: z.array(SidebarBlockSchema).max(60),
  }),
]);

/** The page layout of a definition. */
export type Layout = z.infer<typeof LayoutSchema>;
/** The standard frame's header block. */
export type HeaderBlock = z.infer<typeof HeaderBlockSchema>;
/** The sidebar frame's header block. */
export type ProfileHeaderBlock = z.infer<typeof ProfileHeaderBlockSchema>;
/** A block in the standard body. */
export type BodyBlock = z.infer<typeof BodyBlockSchema>;
/** A block in the sidebar's main column or aside. */
export type SidebarBlock = z.infer<typeof SidebarBlockSchema>;
/** A block inside a `columns` block. */
export type ColumnChildBlock = z.infer<typeof ColumnChildBlockSchema>;
/** Any block, wherever it sits. */
export type Block =
  | BodyBlock
  | ColumnChildBlock
  | HeaderBlock
  | ProfileHeaderBlock
  | SidebarBlock;
