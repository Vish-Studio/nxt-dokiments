import type { Branding, BrandingLogo } from "@/lib/template-engine";

/**
 * A user's logo settings as the branding API returns them: the logo new
 * documents get, the facts Settings shows about its file, and when it last
 * changed. No logo means `logo` and `logoFile` are absent.
 */
export type AccountBranding = Pick<Branding, "logo" | "logoFile"> & {
  /** When the logo last changed, in epoch milliseconds; `0` when it never has. */
  updatedAt: number;
};

/** What a renderer needs to draw a logo: its URL and its size in pixels. */
export type DocumentLogoSource = Pick<BrandingLogo, "height" | "url" | "width">;
