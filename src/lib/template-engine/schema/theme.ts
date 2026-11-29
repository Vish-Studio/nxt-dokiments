import { z } from "zod";

import { themeIdPattern } from "../ids";

/**
 * The looks a theme can build on. Each base is a fixed set of class strings
 * in the renderer; adding one is a code change.
 */
export const themeBases = [
  "brutalist",
  "classic",
  "minimalist",
  "modern",
] as const;

/** One of the {@link themeBases}. */
export type ThemeBase = (typeof themeBases)[number];

/** Fonts the app loads, so a theme may use them. */
export const themeFonts = ["raleway", "urbanist"] as const;

/** One of the {@link themeFonts}. */
export type ThemeFont = (typeof themeFonts)[number];

/** The plan tiers a theme can require. */
export const tiers = ["free", "gold", "silver"] as const;

/** One of the {@link tiers}. */
export type Tier = (typeof tiers)[number];

const HexColorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/);

/**
 * A theme: a base look plus optional overrides.
 *
 * Overrides are applied as inline styles on named slots, so a theme without
 * overrides renders exactly its base's markup.
 */
export const ThemeDefinitionSchema = z.object({
  base: z.enum(themeBases),
  /** Which branding layers users may apply over this theme. */
  brandable: z.array(z.enum(["accent", "logo"])).max(2),
  description: z.string().min(1).max(300),
  id: z.string().regex(themeIdPattern),
  name: z.string().min(1).max(60),
  overrides: z
    .object({
      accent: HexColorSchema.optional(),
      bodyFont: z.enum(themeFonts).optional(),
      eyebrowInk: HexColorSchema.optional(),
      headerBg: HexColorSchema.optional(),
      headerInk: HexColorSchema.optional(),
      titleFont: z.enum(themeFonts).optional(),
    })
    .optional(),
  /** Order in style lists, lowest first. */
  sortOrder: z.int().min(0),
  tier: z.enum(tiers),
});

/** A theme: a base look plus optional overrides. */
export type ThemeDefinition = z.infer<typeof ThemeDefinitionSchema>;
