import { z } from "zod";

import { formatCount } from "@/lib/admin/format";

/**
 * The smallest count the Sharing overview prints. Anything from 1 to 4 reads
 * "Fewer than 5", so a rare document type or a single account's activity can't
 * be picked out of the totals (data minimisation, DPA 2017 s.21(c)).
 */
export const MIN_REPORTED_COUNT = 5;

/**
 * A count as the Sharing overview prints it: "Fewer than 5" for 1 to 4,
 * otherwise the formatted number. Zero stays "0", as it reveals nobody.
 *
 * @example
 * formatReportedCount(3); // "Fewer than 5"
 * formatReportedCount(1946); // "1,946"
 */
export const formatReportedCount = (count: number): string =>
  count > 0 && count < MIN_REPORTED_COUNT
    ? `Fewer than ${MIN_REPORTED_COUNT}`
    : formatCount(count);

/** Whether a count is too small to print (see {@link MIN_REPORTED_COUNT}). */
export const isSuppressedCount = (count: number): boolean =>
  count > 0 && count < MIN_REPORTED_COUNT;

/** Field limits for the support lookup form. */
export const shareLookupLimits = {
  reasonMax: 120,
  reasonMin: 6,
} as const;

/**
 * The support lookup form: the share ID the owner gave, and why the admin is
 * looking (their support request), which goes into the audit log with it.
 *
 * Share IDs are Firestore document IDs, so the check is on shape only (letters,
 * digits, `_` and `-`), never on whether the share exists.
 */
export const shareLookupSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(shareLookupLimits.reasonMin, "Say which support request this is for.")
    .max(
      shareLookupLimits.reasonMax,
      `Keep it under ${shareLookupLimits.reasonMax} characters.`,
    ),
  shareId: z
    .string()
    .trim()
    .regex(
      /^[A-Za-z0-9_-]{6,64}$/,
      "Paste the share ID exactly as the owner sent it.",
    ),
});

/** Values of the support lookup form. */
export type ShareLookupValues = z.infer<typeof shareLookupSchema>;
