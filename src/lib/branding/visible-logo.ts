import type { BrandingLogo } from "@/lib/template-engine";
import type { DocumentBranding } from "@/types/branding";

/**
 * The logo a document actually draws: its frozen logo, unless the owner
 * switched the logo off for it. Hiding never removes the frozen logo, so the
 * owner can turn it back on; this is the single place that decides.
 *
 * @returns The logo to draw, or `undefined` for none.
 */
export const visibleLogo = (document: {
  branding?: DocumentBranding;
  /** Absent means shown, as on documents made before the toggle existed. */
  showLogo?: boolean;
}): BrandingLogo | undefined =>
  document.showLogo === false ? undefined : document.branding?.logo;
