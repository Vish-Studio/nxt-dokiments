import type { LogoContentType } from "./logo-file";

/**
 * Where logo files live and the URLs they are served from.
 *
 * A logo is stored once in the private blob store at `branding/{uid}/{fileId}.{ext}`
 * and never changed or deleted, and it is served from this site at
 * `/logos/{uid}/{fileId}.{ext}`. The file ID is 16 random bytes in base64url
 * (22 characters), so a logo can only be loaded by someone who has a document
 * that shows it.
 */

const extensions: Record<LogoContentType, "jpg" | "png" | "webp"> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

/** The file extension for a logo type. */
export const extensionFor = (contentType: LogoContentType) =>
  extensions[contentType];

/** The type a logo extension stands for, or `undefined` for any other extension. */
export const contentTypeForExtension = (extension: string) =>
  (Object.keys(extensions) as LogoContentType[]).find(
    (contentType) => extensions[contentType] === extension,
  );

/** A Firebase Auth user ID, as it may appear in a logo path. */
const uidPattern = /^[A-Za-z0-9]{1,128}$/;
/** A stored logo's file name: the 22-character file ID and its extension. */
const filePattern = /^([A-Za-z0-9_-]{22})\.(jpg|png|webp)$/;

/**
 * The blob path of a logo.
 *
 * @example
 * logoObjectPath("u1", "AbCdEfGhIjKlMnOpQrStUv", "png"); // "branding/u1/AbCdEfGhIjKlMnOpQrStUv.png"
 */
export const logoObjectPath = (
  uid: string,
  fileId: string,
  extension: string,
) => `branding/${uid}/${fileId}.${extension}`;

/**
 * The same-origin URL a logo is served from.
 *
 * Stored on the logo record next to `path` because the published branding
 * schema has a `url` field, but always derived from the path, here, so the
 * two can never disagree.
 *
 * @example
 * logoUrlFor("branding/u1/AbCdEfGhIjKlMnOpQrStUv.png"); // "/logos/u1/AbCdEfGhIjKlMnOpQrStUv.png"
 */
export const logoUrlFor = (path: string) =>
  `/logos/${path.slice("branding/".length)}`;

/**
 * Checks the two route segments of a logo URL and returns the blob path
 * and type they point at.
 *
 * @returns `null` for anything that isn't exactly a logo path (wrong
 *   characters, a different extension, `..`), so a malformed request never
 *   reaches the store.
 */
export const parseLogoAssetParams = ({
  file,
  uid,
}: {
  file: string;
  uid: string;
}): { contentType: LogoContentType; path: string } | null => {
  const match = filePattern.exec(file);

  if (!uidPattern.test(uid) || !match) return null;

  const contentType = contentTypeForExtension(match[2]);

  return contentType
    ? { contentType, path: logoObjectPath(uid, match[1], match[2]) }
    : null;
};

/**
 * Whether a logo source may be drawn in a document: a same-origin logo URL,
 * or an inline PNG, JPEG or WebP (used while a PDF is captured). Anything
 * else (another site, a protocol-relative URL, SVG, script) is never drawn.
 */
export const isRenderableLogoSrc = (src: string) =>
  /^\/logos\/[A-Za-z0-9]{1,128}\/[A-Za-z0-9_-]{22}\.(jpg|png|webp)$/.test(
    src,
  ) || /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(src);
