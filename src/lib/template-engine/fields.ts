import type { FieldDefinition, FieldOfType } from "./schema/field";
import type { FieldValue, LineItemRow, ListRow } from "./schema/values";

const lineItemsPrefix = "dokiments-items-v1:";
const listPrefix = "dokiments-cv-list-v1:";

const isRecordOfStrings = (row: unknown): row is Record<string, string> =>
  typeof row === "object" &&
  row !== null &&
  !Array.isArray(row) &&
  Object.values(row).every((cell) => typeof cell === "string");

const isLineItemRow = (row: unknown): row is LineItemRow =>
  isRecordOfStrings(row) &&
  typeof row.description === "string" &&
  typeof row.quantity === "string" &&
  typeof row.price === "string";

/**
 * Reads the line items a value holds.
 *
 * Accepts typed rows and the `dokiments-items-v1:` JSON string saved before
 * typed values existed, with the same rules as `readLineItems`.
 *
 * @returns The rows, or `null` when the value is not line items (plain text,
 * an empty value, malformed JSON).
 */
export const readLineItemRows = (value: unknown): LineItemRow[] | null => {
  if (Array.isArray(value)) {
    return value.every(isLineItemRow) ? value : null;
  }

  if (typeof value !== "string" || !value.startsWith(lineItemsPrefix)) {
    return null;
  }

  try {
    const rows: unknown = JSON.parse(value.slice(lineItemsPrefix.length));

    return Array.isArray(rows) && rows.every(isLineItemRow) ? rows : null;
  } catch {
    return null;
  }
};

/**
 * Reads the rows a list value holds.
 *
 * Accepts typed rows and the `dokiments-cv-list-v1:` JSON string. Any other
 * non-blank string is legacy plain text and becomes one row: the field's
 * `defaultItem` with the whole text in its `primaryKey` cell, as
 * `cvListRows` does.
 *
 * @returns The rows; an empty array for an empty or unreadable value.
 */
export const readListRows = (
  field: Pick<FieldOfType<"list">, "defaultItem" | "primaryKey">,
  value: unknown,
): ListRow[] => {
  if (Array.isArray(value)) {
    return value.filter(isRecordOfStrings);
  }

  if (typeof value !== "string") {
    return [];
  }

  if (value.startsWith(listPrefix)) {
    try {
      const rows: unknown = JSON.parse(value.slice(listPrefix.length));

      if (Array.isArray(rows) && rows.every(isRecordOfStrings)) {
        return rows;
      }
    } catch {
      // Not readable as a list: fall through to plain text.
    }
  }

  // The untrimmed text is kept, as today, so line breaks survive.
  return value.trim()
    ? [{ ...field.defaultItem, [field.primaryKey]: value }]
    : [];
};

/**
 * List rows worth showing: at least one cell other than `level` has text.
 * A default level alone does not count.
 */
export const visibleListRows = (rows: readonly ListRow[]): ListRow[] =>
  rows.filter((row) =>
    Object.entries(row).some(([key, cell]) => key !== "level" && cell.trim()),
  );

/**
 * Normalises a stored value for a field, whatever shape it was saved in.
 *
 * - Scalar fields: the string, or `""` for anything else.
 * - `lineItems`: typed rows when the value is line items; otherwise the
 *   string as it is (legacy plain text is shown as lines); `""` for anything
 *   else.
 * - `list`: rows, from typed rows, legacy JSON or legacy plain text.
 *
 * Never throws and never changes the stored value.
 */
export const parseFieldValue = (
  field: FieldDefinition,
  value: unknown,
): FieldValue => {
  switch (field.type) {
    case "lineItems":
      return (
        readLineItemRows(value) ?? (typeof value === "string" ? value : "")
      );
    case "list":
      return readListRows(field, value);
    default:
      return typeof value === "string" ? value : "";
  }
};

/**
 * Whether a field counts as not filled in.
 *
 * Blank text is empty, and so are line items whose rows are all blank and a
 * list with no visible rows.
 */
export const isFieldValueEmpty = (
  field: FieldDefinition,
  value: unknown,
): boolean => {
  const parsed = parseFieldValue(field, value);

  if (typeof parsed === "string") {
    return !parsed.trim();
  }

  if (field.type === "list") {
    return visibleListRows(parsed as ListRow[]).length === 0;
  }

  return (parsed as LineItemRow[]).every(
    (row) =>
      !row.description.trim() && !row.quantity.trim() && !row.price.trim(),
  );
};

/**
 * A field's value as plain text, for `{{key}}` placeholders, search and
 * accessible labels.
 *
 * Line items become one line per row (`description, quantity x price`);
 * list rows become one line per row with their non-level cells joined by
 * `" · "`.
 */
export const fieldValueToPlainText = (
  field: FieldDefinition,
  value: unknown,
): string => {
  const parsed = parseFieldValue(field, value);

  if (typeof parsed === "string") {
    return parsed;
  }

  if (field.type === "list") {
    return visibleListRows(parsed as ListRow[])
      .map((row) =>
        Object.entries(row)
          .filter(([key, cell]) => key !== "level" && cell.trim())
          .map(([, cell]) => cell.trim())
          .join(" · "),
      )
      .join("\n");
  }

  return (parsed as LineItemRow[])
    .map((row) =>
      [
        row.description.trim(),
        [row.quantity, row.price].filter((cell) => cell.trim()).join(" x "),
      ]
        .filter(Boolean)
        .join(", "),
    )
    .join("\n");
};

/**
 * A level cell as a whole number from 0 to 100, as `clampLevel` does:
 * rounded, clamped, and 0 when it is not a number.
 */
export const clampLevel = (level: string) => {
  const number = Number(level);

  return Number.isFinite(number)
    ? Math.min(100, Math.max(0, Math.round(number)))
    : 0;
};
