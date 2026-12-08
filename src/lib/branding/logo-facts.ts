import type { AccountBranding } from "@/types/branding";

const numberFormatter = new Intl.NumberFormat("en-GB");
const dateFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "2-digit",
  year: "2-digit",
});

/**
 * The facts line under the Logo card's previews: pixel size, file size and
 * the day it was added (dd/mm/yy, in the viewer's time zone). The file size
 * and date are left out when the record has no file facts.
 *
 * @example
 * formatLogoFacts(logo, logoFile); // "770 × 300 px · 20 KB · added 29/11/26"
 */
export const formatLogoFacts = (
  logo: NonNullable<AccountBranding["logo"]>,
  logoFile: AccountBranding["logoFile"],
) => {
  const size = `${numberFormatter.format(logo.width)} × ${numberFormatter.format(logo.height)} px`;

  if (!logoFile) return size;

  const kilobytes = Math.max(1, Math.round(logoFile.sizeBytes / 1024));

  return `${size} · ${numberFormatter.format(kilobytes)} KB · added ${dateFormatter.format(logoFile.uploadedAt)}`;
};
