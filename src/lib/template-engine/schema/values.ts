import { z } from "zod";

import { FieldKeySchema } from "./field";

/** One row of a line items field. Cells stay strings, as the author typed them. */
export const LineItemRowSchema = z.object({
  description: z.string().max(2_000),
  price: z.string().max(2_000),
  quantity: z.string().max(2_000),
});

/** One row of a list field, keyed by its item fields' keys. */
export const ListRowSchema = z.record(FieldKeySchema, z.string().max(2_000));

/**
 * A stored field value.
 *
 * - a string, for every scalar field, and for a line items or list value
 *   saved before typed values existed (prefixed JSON or plain text);
 * - line item rows, for a `lineItems` field;
 * - list rows, for a `list` field.
 */
export const FieldValueSchema = z.union([
  z.string().max(20_000),
  z.array(LineItemRowSchema).max(200),
  z.array(ListRowSchema).max(50),
]);

/**
 * A document's values, keyed by field key.
 *
 * The key count and total size limits are checked where values are written
 * (the documents API), not here, so this schema stays convertible to JSON
 * Schema.
 */
export const DocumentValuesSchema = z.record(FieldKeySchema, FieldValueSchema);

/**
 * Per-document number and date formatting, frozen when the document is made.
 * An unset member means values are shown exactly as typed.
 */
export const DocumentSettingsSchema = z.object({
  /** An ISO 4217 code, such as `"MUR"`. */
  currency: z
    .string()
    .regex(/^[A-Z]{3}$/)
    .optional(),
  /** A BCP 47 tag, such as `"en-MU"`. */
  locale: z.string().min(2).max(35).optional(),
});

/** One row of a line items field. */
export type LineItemRow = z.infer<typeof LineItemRowSchema>;
/** One row of a list field. */
export type ListRow = z.infer<typeof ListRowSchema>;
/** A stored field value. */
export type FieldValue = z.infer<typeof FieldValueSchema>;
/** A document's values, keyed by field key. */
export type DocumentValues = Record<string, FieldValue>;
/** Per-document number and date formatting. */
export type DocumentSettings = z.infer<typeof DocumentSettingsSchema>;
