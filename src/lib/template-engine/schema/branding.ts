import { z } from "zod";

/** An uploaded logo, served from this site's own origin. */
export const BrandingLogoSchema = z.object({
  contentType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  /** Pixels. */
  height: z.int().min(1).max(2_000),
  /** Storage path, such as `branding/{uid}/{fileId}.png`. */
  path: z.string().min(1).max(300),
  /** Same-origin URL the renderer loads it from. */
  url: z.string().min(1).max(300),
  /** Pixels. */
  width: z.int().min(1).max(2_000),
});

/**
 * The part of a user's branding a document freezes in its snapshot.
 *
 * Default sender details are not part of it: they are prefill only, copied
 * into a document's values, never rendered from branding.
 */
export const BrandingSnapshotSchema = z.object({
  /** `#rrggbb`, applied to the theme's accent slots when it is brandable. */
  accent: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional(),
  footerText: z.string().max(200).optional(),
  logo: BrandingLogoSchema.optional(),
});

/** A user's branding, stored at `users/{uid}/branding/profile`. */
export const BrandingSchema = BrandingSnapshotSchema.extend({
  /** Prefill defaults for the sender roles, ahead of the profile. */
  sender: z
    .object({
      address: z.string().max(500).optional(),
      brn: z.string().max(50).optional(),
      email: z.string().max(254).optional(),
      name: z.string().max(200).optional(),
      phone: z.string().max(50).optional(),
    })
    .optional(),
  /** Epoch milliseconds. */
  updatedAt: z.int().min(0),
});

/** An uploaded logo. */
export type BrandingLogo = z.infer<typeof BrandingLogoSchema>;
/** The branding a document freezes. */
export type BrandingSnapshot = z.infer<typeof BrandingSnapshotSchema>;
/** A user's branding. */
export type Branding = z.infer<typeof BrandingSchema>;
