import type { FieldType } from "./roles";
import type { Block, Layout } from "./schema/block";

/** A path into a definition, as zod reports it: `["layout", "body", 2]`. */
export type DefinitionPath = (number | string)[];

/** A block and where it sits in the definition. */
export type LocatedBlock = { block: Block; path: DefinitionPath };

/**
 * Every block in a layout, in reading order, with its path.
 *
 * The header comes first, then the body (or main column, then aside). A
 * `columns` block is listed before its children.
 */
export const listBlocks = (layout: Layout): LocatedBlock[] => {
  const located: LocatedBlock[] = [
    { block: layout.header, path: ["layout", "header"] },
  ];
  const slots =
    layout.frame === "standard"
      ? ([["body", layout.body]] as const)
      : ([
          ["main", layout.main],
          ["aside", layout.aside],
        ] as const);

  for (const [slot, blocks] of slots) {
    blocks.forEach((block, index) => {
      const path = ["layout", slot, index];

      located.push({ block, path });

      if (block.type === "columns") {
        block.columns.forEach((column, columnIndex) => {
          column.blocks.forEach((child, childIndex) => {
            located.push({
              block: child,
              path: [...path, "columns", columnIndex, "blocks", childIndex],
            });
          });
        });
      }
    });
  }

  return located;
};

/**
 * A field a block names, the setting that names it, and the field types
 * that setting accepts.
 */
export type FieldReference = {
  accepts: readonly FieldType[];
  key: string;
  setting: DefinitionPath;
};

const scalarTypes: readonly FieldType[] = [
  "date",
  "email",
  "money",
  "multiline",
  "number",
  "phone",
  "select",
  "signature",
  "text",
];
const inlineTypes = scalarTypes.filter((type) => type !== "multiline");
const contactTypes: readonly FieldType[] = ["email", "phone", "text"];

/**
 * The top-level fields a block names, so a validator can check each one
 * exists and has a type the block can show.
 *
 * Keys of list item fields (a timeline's `titleKey`) are not field keys and
 * are not returned; `validateDefinition` checks them against the list.
 */
export const blockFieldReferences = (block: Block): FieldReference[] => {
  switch (block.type) {
    case "header":
      return block.titleField
        ? [
            {
              accepts: ["text"],
              key: block.titleField,
              setting: ["titleField"],
            },
          ]
        : [];
    case "profileHeader":
      return [
        { accepts: ["text"], key: block.nameField, setting: ["nameField"] },
        {
          accepts: ["text"],
          key: block.jobTitleField,
          setting: ["jobTitleField"],
        },
        ...block.contactFields.map((key, index) => ({
          accepts: contactTypes,
          key,
          setting: ["contactFields", index],
        })),
      ];
    case "parties":
      return block.columns.flatMap((column, columnIndex) =>
        column.fields.map((key, index) => ({
          accepts: scalarTypes,
          key,
          setting: ["columns", columnIndex, "fields", index],
        })),
      );
    case "fieldGrid":
      return block.fields.map((key, index) => ({
        accepts: inlineTypes,
        key,
        setting: ["fields", index],
      }));
    case "field":
      return [{ accepts: scalarTypes, key: block.field, setting: ["field"] }];
    case "lineItems":
      return [
        {
          accepts: ["lineItems", "multiline"],
          key: block.field,
          setting: ["field"],
        },
      ];
    case "totals":
      return block.rows.map((row, index) => ({
        accepts: ["money"],
        key: row.field,
        setting: ["rows", index, "field"],
      }));
    case "about":
      return [{ accepts: ["multiline"], key: block.field, setting: ["field"] }];
    case "timeline":
      return [
        { accepts: ["list"], key: block.field, setting: ["field"] },
        ...(block.headingField
          ? [
              {
                accepts: ["text"] as const,
                key: block.headingField,
                setting: ["headingField"],
              },
            ]
          : []),
      ];
    case "meters":
      return [{ accepts: ["list"], key: block.field, setting: ["field"] }];
    case "skills":
      return [
        { accepts: ["list"], key: block.field, setting: ["field"] },
        {
          accepts: ["select"],
          key: block.displayField,
          setting: ["displayField"],
        },
      ];
    case "columns":
    case "divider":
    case "pageBreak":
    case "spacer":
    case "text":
      return [];
  }
};

/**
 * The keys a fixed text names as `{{key}}` placeholders, in order of first
 * appearance.
 *
 * @example
 * placeholderKeys("Due {{dueDate}}, ref {{invoiceNumber}}"); // ["dueDate", "invoiceNumber"]
 */
export const placeholderKeys = (text: string): string[] => [
  ...new Set(
    [...text.matchAll(/\{\{\s*([a-zA-Z0-9]+)\s*\}\}/g)].map(
      (match) => match[1],
    ),
  ),
];
