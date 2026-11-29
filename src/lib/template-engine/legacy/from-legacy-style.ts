import type { ThemeBase, ThemeDefinition, Tier } from "../schema/theme";
import { themeBases } from "../schema/theme";
import { originalStyles } from "./original-catalog";

/** A style as the catalog declared it before the engine. */
export type LegacyStyle = {
  description: string;
  id: string;
  name: string;
  tier: Tier;
};

/**
 * Converts a style from before the engine into a theme with the same look.
 *
 * The style's ID is its base, with no overrides, so it renders exactly the
 * classes the old renderer used. An ID that is not a known base falls back
 * to `classic`, as the old snapshot parser did.
 *
 * @example
 * fromLegacyStyle({ description: "…", id: "modern", name: "Modern", tier: "silver" }).base; // "modern"
 */
export const fromLegacyStyle = (style: LegacyStyle): ThemeDefinition => {
  const base = (themeBases as readonly string[]).includes(style.id)
    ? (style.id as ThemeBase)
    : "classic";
  const order = originalStyles.findIndex((original) => original.id === base);

  return {
    base,
    brandable: ["accent", "logo"],
    description: style.description,
    id: base,
    name: style.name,
    sortOrder: order === -1 ? 0 : order,
    tier: style.tier,
  };
};
