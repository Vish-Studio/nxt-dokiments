import type { LogoCardAlert } from "./logo-card-state";
import type { LogoRefusal } from "./logo-file";

/**
 * What to tell the user about a refused logo: a bold first sentence saying
 * what is wrong, then one saying how to fix it.
 */
export type LogoRefusalCopy = { detail: string; title: string };

const numberFormatter = new Intl.NumberFormat("en-GB");
const megabyteFormatter = new Intl.NumberFormat("en-GB", {
  maximumFractionDigits: 1,
  minimumFractionDigits: 1,
});

/**
 * A byte count in megabytes (1,048,576 bytes each), to one decimal place.
 *
 * @example
 * formatMegabytes(2_516_582); // "2.4"
 */
export const formatMegabytes = (size: number) =>
  megabyteFormatter.format(size / 1_048_576);

const copyFor: {
  [Reason in LogoRefusal["reason"]]: (
    refusal: Extract<LogoRefusal, { reason: Reason }>,
  ) => LogoRefusalCopy;
} = {
  svg: () => ({
    detail: "Export your logo as a PNG, JPEG or WebP image and upload that.",
    title: "This file is an SVG, which can't be used.",
  }),
  tooLarge: ({ size }) => ({
    detail: "Export a smaller PNG or WebP and upload that.",
    title: `This file is ${formatMegabytes(size)} MB, over the 1 MB limit.`,
  }),
  tooManyPixels: ({ height, width }) => ({
    detail: "Resize it so its longest side is 2,000 px or less.",
    title: `This image is ${numberFormatter.format(width)} × ${numberFormatter.format(height)} px, over the 2,000 px limit.`,
  }),
  type: ({ label }) => ({
    detail: "Upload a PNG, JPEG or WebP image.",
    title: label
      ? `This file is a ${label}, which can't be used.`
      : "This type of file can't be used.",
  }),
  unreadable: () => ({
    detail: "Save it again as a PNG, JPEG or WebP and upload that.",
    title: "We couldn't read this file as an image.",
  }),
};

/**
 * The words for a refused logo, the same in the browser and in the upload
 * route's error message.
 *
 * @example
 * logoRefusalCopy({ reason: "tooLarge", size: 2_516_582 });
 * // { detail: "Export a smaller PNG or WebP and upload that.", title: "This file is 2.4 MB, over the 1 MB limit." }
 */
export const logoRefusalCopy = (refusal: LogoRefusal): LogoRefusalCopy =>
  (copyFor[refusal.reason] as (refusal: LogoRefusal) => LogoRefusalCopy)(
    refusal,
  );

/** The words for an upload that never reached the server or failed there. */
export const logoUploadFailedCopy: LogoRefusalCopy = {
  detail: "Check your connection and try again. Nothing was changed.",
  title: "Your logo couldn't be uploaded.",
};

/** The words for an upload refused because the account uploaded too many logos this hour. */
export const logoRateLimitedCopy: LogoRefusalCopy = {
  detail: "Try again later. Nothing was changed.",
  title: "You've changed your logo many times in the last hour.",
};

/** The words for a remove that failed; the logo is still in place. */
export const logoRemoveFailedCopy: LogoRefusalCopy = {
  detail: "Check your connection and try again. It is still on new documents.",
  title: "Your logo couldn't be removed.",
};

const refusalReasons = new Set<LogoRefusal["reason"]>([
  "svg",
  "tooLarge",
  "tooManyPixels",
  "type",
  "unreadable",
]);

/**
 * Reads the refusal the upload route sends with a `413`, `415` or `422`
 * (`{ error, refusal }`). Anything unexpected reads as `unreadable`, so the
 * card always has words for it and never shows server text.
 *
 * @example
 * parseLogoRefusal({ refusal: { reason: "svg" } }); // { reason: "svg" }
 */
export const parseLogoRefusal = (body: unknown): LogoRefusal => {
  const refusal = (body as { refusal?: Record<string, unknown> } | null)
    ?.refusal;
  const reason = refusal?.reason as LogoRefusal["reason"] | undefined;

  if (!refusal || !reason || !refusalReasons.has(reason)) {
    return { reason: "unreadable" };
  }
  if (reason === "tooLarge") {
    return typeof refusal.size === "number"
      ? { reason, size: refusal.size }
      : { reason: "unreadable" };
  }
  if (reason === "tooManyPixels") {
    return typeof refusal.width === "number" &&
      typeof refusal.height === "number"
      ? { height: refusal.height, reason, width: refusal.width }
      : { reason: "unreadable" };
  }
  if (reason === "type") {
    return typeof refusal.label === "string"
      ? {
          label: refusal.label as Extract<
            LogoRefusal,
            { reason: "type" }
          >["label"],
          reason,
        }
      : { reason };
  }

  return { reason };
};

/**
 * The words for any alert the Logo card shows.
 *
 * @example
 * logoAlertCopy({ kind: "uploadFailed" }).title; // "Your logo couldn't be uploaded."
 */
export const logoAlertCopy = (alert: LogoCardAlert): LogoRefusalCopy => {
  switch (alert.kind) {
    case "rateLimited":
      return logoRateLimitedCopy;
    case "refusal":
      return logoRefusalCopy(alert.refusal);
    case "removeFailed":
      return logoRemoveFailedCopy;
    case "uploadFailed":
      return logoUploadFailedCopy;
  }
};
