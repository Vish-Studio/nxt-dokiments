import {
  clampLevel,
  fieldValueToPlainText,
  readLineItemRows,
  readListRows,
  visibleListRows,
} from "./fields";
import { placeholderKeys } from "./layout";
import type { Block, HeaderBlock, ProfileHeaderBlock } from "./schema/block";
import type { TemplateDefinition } from "./schema/definition";
import type { FieldDefinition } from "./schema/field";
import type {
  ResolvedBlock,
  ResolvedContact,
  ResolvedDocument,
  ResolvedField,
  ResolvedHeader,
  ResolvedLineItem,
  ResolvedLogo,
  ResolvedPartyRow,
  ResolvedProfileHeader,
  ResolveOptions,
} from "./schema/resolved";
import type { ThemeDefinition } from "./schema/theme";
import type { LineItemRow } from "./schema/values";

/** What `resolve()` needs to know about a document. */
export type ResolveInput = {
  definition: TemplateDefinition;
  /**
   * The document's frozen logo, with its alternative text already worked out
   * (the engine never reads sender names). Absent means no logo.
   */
  logo?: Omit<ResolvedLogo, "align">;
  options?: Partial<ResolveOptions>;
  /** The template's own name, for `templateName` labels. */
  templateName: string;
  theme: Pick<ThemeDefinition, "base" | "brandable">;
  /** The document type's name, for `typeName` labels. */
  typeName: string;
  /** Stored values, in any shape they were saved in. */
  values: Readonly<Record<string, unknown>>;
};

const defaultOptions: ResolveOptions = {
  density: "default",
  highlightedFields: new Set(),
  layout: "responsive",
  showPlaceholders: false,
};

const contactKinds: Record<string, ResolvedContact["kind"]> = {
  "person.email": "email",
  "person.location": "location",
  "person.phone": "phone",
  "person.website": "website",
};

/** A line item's amount, as `itemAmount` printed it. */
const lineAmount = ({ price, quantity }: LineItemRow) => {
  if (!quantity.trim() || !price.trim()) return "—";

  const amount = Number(quantity) * Number(price);

  return Number.isFinite(amount) ? amount.toFixed(2) : "—";
};

type Context = {
  fields: Map<string, FieldDefinition>;
  input: ResolveInput;
  options: ResolveOptions;
};

/** A field's stored value as trimmed text ("" when absent). */
const textOf = (context: Context, key: string) => {
  const field = context.fields.get(key);
  const value = context.input.values[key];

  if (!field) return typeof value === "string" ? value.trim() : "";

  return fieldValueToPlainText(field, value).trim();
};

/**
 * A field resolved the way the old renderer's `valueFor` did: the value, or
 * in the editor preview the placeholder (or "—") when empty; highlighted in
 * the preview whenever its key is listed, filled or not.
 */
const resolveField = (context: Context, key: string): ResolvedField => {
  const field = context.fields.get(key);
  const value = textOf(context, key);
  const { highlightedFields, showPlaceholders } = context.options;

  return {
    isEmpty: !value,
    isHighlighted: showPlaceholders && highlightedFields.has(key),
    key,
    label: field?.label ?? key,
    text: value || (showPlaceholders ? field?.placeholder || "—" : ""),
  };
};

const nameFrom = (context: Context, source: HeaderBlock["eyebrow"]): string =>
  source === "typeName"
    ? context.input.typeName
    : source === "templateName"
      ? context.input.templateName
      : source.text;

/**
 * The logo a header shows: the input's logo, only when the header block opts
 * in and the theme lets a logo be shown. Spread into the header so a header
 * without a logo has no `logo` key at all.
 */
const headerLogo = (
  context: Context,
  block: HeaderBlock | ProfileHeaderBlock,
): { logo?: ResolvedLogo } =>
  context.input.logo &&
  block.logo &&
  context.input.theme.brandable.includes("logo")
    ? { logo: { ...context.input.logo, align: block.logo.align } }
    : {};

const resolveHeader = (
  context: Context,
  block: HeaderBlock,
): ResolvedHeader => ({
  eyebrow: nameFrom(context, block.eyebrow),
  kind: "header",
  ...headerLogo(context, block),
  // The title never shows a placeholder or a highlight.
  title:
    (block.titleField ? textOf(context, block.titleField) : "") ||
    nameFrom(context, block.titleFallback),
});

const resolveProfileHeader = (
  context: Context,
  block: ProfileHeaderBlock,
): ResolvedProfileHeader => {
  const name = textOf(context, block.nameField);
  const jobTitle = textOf(context, block.jobTitleField);

  return {
    contacts: block.contactFields.flatMap((key): ResolvedContact[] => {
      const text = textOf(context, key);
      const role = context.fields.get(key)?.role;
      const kind =
        (role && contactKinds[role]) || contactKinds[`person.${key}`];

      return text && kind ? [{ kind, text }] : [];
    }),
    jobTitle: {
      isEmpty: !jobTitle,
      text: jobTitle || block.jobTitlePlaceholder,
    },
    kind: "profileHeader",
    ...headerLogo(context, block),
    name: { isEmpty: !name, text: name || block.namePlaceholder },
  };
};

const isVisible = (context: Context, block: Block) => {
  if (!block.visibleWhen || context.options.showPlaceholders) return true;

  return "filled" in block.visibleWhen
    ? Boolean(textOf(context, block.visibleWhen.filled))
    : textOf(context, block.visibleWhen.equals.field) ===
        block.visibleWhen.equals.value;
};

const listRows = (context: Context, key: string) => {
  const field = context.fields.get(key);

  return field?.type === "list"
    ? visibleListRows(readListRows(field, context.input.values[key]))
    : [];
};

const resolveBlock = (context: Context, block: Block): ResolvedBlock | null => {
  if (!isVisible(context, block)) return null;

  const { highlightedFields, showPlaceholders } = context.options;

  switch (block.type) {
    case "parties":
      return {
        columns: block.columns.map((column) => ({
          label: column.label,
          rows: column.fields.flatMap((key, index): ResolvedPartyRow[] => {
            const field = context.fields.get(key);
            const value = textOf(context, key);
            const isFirst = index === 0;

            if (!field) return [];
            // Optional contact lines must not look like real data when empty.
            if (!isFirst && !field.role?.endsWith(".address") && !value)
              return [];
            // Saved and printed documents leave an empty name or address out.
            if (!value && !showPlaceholders) return [];

            const prefix = field.role === "client.brn" ? "BRN: " : "";

            return [
              {
                isEmpty: !value,
                isFirst,
                isHighlighted:
                  !value && showPlaceholders && highlightedFields.has(key),
                key,
                label: field.label,
                text: `${prefix}${value || field.placeholder || "—"}`,
              },
            ];
          }),
        })),
        id: block.id,
        kind: "parties",
      };
    case "fieldGrid":
      return {
        fields: block.fields.map((key) => resolveField(context, key)),
        id: block.id,
        kind: "fieldGrid",
      };
    case "field": {
      const field = resolveField(context, block.field);
      const role = context.fields.get(block.field)?.role;
      const heading =
        typeof block.heading === "object"
          ? { hidden: false, text: block.heading.text }
          : { hidden: block.heading === "hidden", text: field.label };

      return {
        field,
        heading,
        id: block.id,
        kind: "field",
        style:
          role === "signature.sender" && !field.isEmpty ? "signature" : "body",
      };
    }
    case "text": {
      let text = block.text;

      for (const key of placeholderKeys(block.text)) {
        text = text.replace(
          new RegExp(`\\{\\{\\s*${key}\\s*\\}\\}`, "g"),
          textOf(context, key),
        );
      }

      return { heading: block.heading, id: block.id, kind: "text", text };
    }
    case "lineItems": {
      const raw = context.input.values[block.field];
      // The stored string itself, not its plain text: it may be prefixed JSON.
      const stored = typeof raw === "string" ? raw.trim() : "";
      const placeholder = context.fields.get(block.field)?.placeholder;
      const field = {
        isHighlighted: showPlaceholders && highlightedFields.has(block.field),
        text: stored || (showPlaceholders ? placeholder || "—" : ""),
      };
      const rows = readLineItemRows(Array.isArray(raw) ? raw : field.text);

      return {
        content: rows
          ? {
              rows: rows.map((row): ResolvedLineItem => ({
                amount: lineAmount(row),
                description: row.description || "—",
                price: row.price || "—",
                quantity: row.quantity || "—",
              })),
            }
          : { lines: field.text.split("\n") },
        heading: block.heading ?? "Items",
        id: block.id,
        isHighlighted: field.isHighlighted,
        kind: "lineItems",
      };
    }
    case "totals":
      return {
        id: block.id,
        kind: "totals",
        rows: block.rows.map((row) => resolveField(context, row.field)),
      };
    case "about": {
      const text = textOf(context, block.field);

      return {
        heading: block.heading,
        id: block.id,
        isEmpty: !text,
        kind: "about",
        text: text || block.placeholder,
      };
    }
    case "timeline": {
      const rows = listRows(context, block.field);

      if (!rows.length && !block.alwaysShow) return null;

      const cell = (row: Record<string, string>, key?: string) =>
        key ? row[key]?.trim() || undefined : undefined;

      return {
        emptyText: block.emptyText,
        entries: rows.map((row) => ({
          description: cell(row, block.descriptionKey),
          period: cell(row, block.periodKey),
          subtitle: cell(row, block.subtitleKey),
          title: cell(row, block.titleKey) ?? block.titleFallback,
        })),
        heading:
          (block.headingField && textOf(context, block.headingField)) ||
          block.heading,
        id: block.id,
        kind: "timeline",
      };
    }
    case "meters":
    case "skills": {
      const rows = listRows(context, block.field);

      if (!rows.length) return null;

      const items = rows.map((row) => ({
        level: clampLevel(row[block.levelKey] ?? "0"),
        name: row[block.nameKey],
      }));

      return block.type === "meters"
        ? { heading: block.heading, id: block.id, items, kind: "meters" }
        : {
            display:
              textOf(context, block.displayField) === "list" ? "chips" : "bars",
            heading: block.heading,
            id: block.id,
            items,
            kind: "skills",
          };
    }
    case "columns":
      return {
        columns: block.columns.map((column) =>
          resolveBlocks(context, column.blocks),
        ),
        id: block.id,
        kind: "columns",
        ratio: block.ratio,
      };
    case "divider":
    case "pageBreak":
      return { id: block.id, kind: block.type };
    case "spacer":
      return { id: block.id, kind: "spacer", size: block.size };
    case "header":
    case "profileHeader":
      return null;
  }
};

const resolveBlocks = (context: Context, blocks: readonly Block[]) =>
  blocks.flatMap((block) => {
    const resolved = resolveBlock(context, block);
    return resolved ? [resolved] : [];
  });

/**
 * Works out everything a renderer prints for a document.
 *
 * It applies every value rule in one place (placeholders, highlights, hidden
 * party lines, line item parsing, list filtering, fallbacks), so the HTML
 * and PDF renderers only draw what they are given and can never disagree.
 * It never computes totals: it shows stored values, as documents always
 * have. Pure; it never throws.
 *
 * @example
 * const resolved = resolve({ definition, options: { density: "compact" }, templateName, theme, typeName, values });
 */
export const resolve = (input: ResolveInput): ResolvedDocument => {
  const options = { ...defaultOptions, ...input.options };
  const context: Context = {
    fields: new Map(input.definition.fields.map((field) => [field.key, field])),
    input,
    options,
  };
  const { layout } = input.definition;

  return layout.frame === "standard"
    ? {
        base: input.theme.base,
        body: resolveBlocks(context, layout.body),
        frame: "standard",
        header: resolveHeader(context, layout.header),
        options,
      }
    : {
        aside: resolveBlocks(context, layout.aside),
        base: input.theme.base,
        frame: "sidebar",
        header: resolveProfileHeader(context, layout.header),
        main: resolveBlocks(context, layout.main),
        options,
      };
};
