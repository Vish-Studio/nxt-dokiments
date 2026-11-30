import { z } from "zod";

/** An uploaded logo, served from this site's own origin. */
export const BrandingLogoSchema = z.object({
  contentType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  /** Pixels. */
  height: z.int().min(1).max(2_000),
  /** Storage path: `branding/{uid}/{22-character file ID}.{png|jpg|webp}`. */
  path: z
    .string()
    .max(300)
    .regex(/^branding\/[A-Za-z0-9]{1,128}\/[A-Za-z0-9_-]{22}\.(png|jpg|webp)$/),
  /** Same-origin URL the renderer loads it from: `/logos/{uid}/{file}`, derived from `path`. */
  url: z
    .string()
    .max(300)
    .regex(/^\/logos\/[A-Za-z0-9]{1,128}\/[A-Za-z0-9_-]{22}\.(png|jpg|webp)$/),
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
  /**
   * Facts about the uploaded logo file, shown in Settings only. Kept off
   * `BrandingLogo` on purpose: a document copies `logo`, and the original
   * file name must never travel into documents or reach their recipients.
   */
  logoFile: z
    .object({
      /** The file name as uploaded, trimmed, at most 200 characters. */
      name: z.string().min(1).max(200),
      /** The file's size in bytes, at most 1,048,576. */
      sizeBytes: z.int().min(1).max(1_048_576),
      /** When it was uploaded, in epoch milliseconds. */
      uploadedAt: z.int().min(0),
    })
    .optional(),
  /**
   * How many logos were uploaded in the current hour-long window, so the
   * upload route can refuse a flood of uploads. Never shown to anyone.
   */
  uploads: z
    .object({
      /** Uploads since `windowStartedAt`. */
      count: z.int().min(0),
      /** When the current window began, in epoch milliseconds. */
      windowStartedAt: z.int().min(0),
    })
    .optional(),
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
