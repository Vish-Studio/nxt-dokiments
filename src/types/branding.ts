import type {
  Branding,
  BrandingLogo,
  BrandingSnapshot,
} from "@/lib/template-engine";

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

/**
 * The branding a document keeps: the logo it was created with. Frozen when
 * the document is created and never changed afterwards, so replacing or
 * removing the account's logo never alters a finished, shared or signed
 * document. Absent means the document has no logo, which is the case for
 * every document made before logos existed.
 */
export type DocumentBranding = Pick<BrandingSnapshot, "logo">;
