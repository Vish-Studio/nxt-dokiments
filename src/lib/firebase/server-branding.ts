import "server-only";

import {
  getFirestoreDocument,
  patchFirestoreDocument,
  readInteger,
  readMap,
  readString,
  readTimestamp,
  toIntegerValue,
  toMapValue,
  toStringValue,
  toTimestampValue,
  type FirestoreFields,
  type FirestoreValue,
} from "@/lib/firebase/server-firestore";
import {
  BrandingLogoSchema,
  type Branding,
  type BrandingLogo,
} from "@/lib/template-engine";
import type { AuthSession } from "@/types/auth";
import { logoUrlFor } from "@/lib/branding/logo-paths";
import type { AccountBranding } from "@/types/branding";

/**
 * Where a user's branding lives: one record per account, at a fixed ID, so
 * reading it needs no query and writing it needs no read first.
 */
const brandingPath = (uid: string) => `users/${uid}/branding/profile`;

/** The fields removing a logo replaces, so the two left out are removed. */
const clearMask = ["logo", "logoFile", "updatedAt"];
/** Saving a logo also records the upload in the rate-limit window. */
const saveMask = [...clearMask, "uploads"];

/** How long one upload window lasts, in milliseconds. */
export const LOGO_UPLOAD_WINDOW_MS = 60 * 60 * 1000;
/** How many logos one account may upload in one window. */
export const LOGO_UPLOADS_PER_WINDOW = 20;

/** Uploads counted in the current window. */
export type LogoUploadWindow = { count: number; windowStartedAt: number };

/**
 * The window the next upload falls into: the stored one while it is under an
 * hour old, otherwise a fresh one starting now.
 */
export const nextUploadWindow = (
  stored: LogoUploadWindow | undefined,
  now: number,
): LogoUploadWindow =>
  stored && now - stored.windowStartedAt < LOGO_UPLOAD_WINDOW_MS
    ? stored
    : { count: 0, windowStartedAt: now };

/**
 * Reads how many logos the signed-in user uploaded in the current window.
 *
 * @returns The stored window, or `undefined` when there is none or it can't
 *   be read (treated as no uploads yet).
 * @throws When the Firestore request fails.
 */
export const getLogoUploadWindow = async (
  session: AuthSession,
): Promise<LogoUploadWindow | undefined> => {
  const document = await getFirestoreDocument(
    brandingPath(session.user.uid),
    session.idToken,
  );
  const fields = readMap(document?.fields?.uploads);
  const count = readInteger(fields.count);
  const windowStartedAt = Date.parse(
    readTimestamp(fields.windowStartedAt) ?? "",
  );

  return count !== undefined && Number.isFinite(windowStartedAt)
    ? { count, windowStartedAt }
    : undefined;
};

/**
 * A logo as a Firestore map value. Reused wherever a logo is copied, so a
 * document's frozen logo has exactly the record's shape.
 */
export const toBrandingLogoValue = (logo: BrandingLogo): FirestoreValue =>
  toMapValue({
    contentType: toStringValue(logo.contentType),
    height: toIntegerValue(logo.height),
    path: toStringValue(logo.path),
    url: toStringValue(logo.url),
    width: toIntegerValue(logo.width),
  });

/**
 * Reads a stored logo map back into a logo.
 *
 * @returns The logo, or `undefined` when the field is absent, doesn't match
 *   the logo schema, or its URL isn't the one its path gives. The schema only
 *   allows a `/logos/...` URL and a path in a user's own logo folder, so a
 *   malformed record can never put another site's image into a document.
 */
export const parseBrandingLogo = (
  value: FirestoreValue | undefined,
): BrandingLogo | undefined => {
  if (!value || !("mapValue" in value)) return undefined;

  const fields = readMap(value);
  const parsed = BrandingLogoSchema.safeParse({
    contentType: readString(fields.contentType),
    height: readInteger(fields.height),
    path: readString(fields.path),
    url: readString(fields.url),
    width: readInteger(fields.width),
  });

  return parsed.success && parsed.data.url === logoUrlFor(parsed.data.path)
    ? parsed.data
    : undefined;
};

const parseLogoFile = (
  value: FirestoreValue | undefined,
): Branding["logoFile"] => {
  if (!value || !("mapValue" in value)) return undefined;

  const fields = readMap(value);
  const name = readString(fields.name);
  const sizeBytes = readInteger(fields.sizeBytes);
  const uploadedAt = Date.parse(readTimestamp(fields.uploadedAt) ?? "");

  return name && sizeBytes && Number.isFinite(uploadedAt)
    ? { name, sizeBytes, uploadedAt }
    : undefined;
};

const parseAccountBranding = (
  fields: FirestoreFields | undefined,
): AccountBranding => {
  const logo = parseBrandingLogo(fields?.logo);
  const logoFile = logo ? parseLogoFile(fields?.logoFile) : undefined;

  return {
    ...(logo ? { logo } : {}),
    ...(logoFile ? { logoFile } : {}),
    updatedAt: Date.parse(readTimestamp(fields?.updatedAt) ?? "") || 0,
  };
};

/**
 * Reads the signed-in user's logo settings.
 *
 * @returns The branding; an account that has never added a logo gets one
 *   with no `logo` and an `updatedAt` of `0`.
 * @throws When the Firestore request fails.
 */
export const getBranding = async (
  session: AuthSession,
): Promise<AccountBranding> => {
  const document = await getFirestoreDocument(
    brandingPath(session.user.uid),
    session.idToken,
  );

  return parseAccountBranding(document?.fields);
};

/**
 * Records a newly uploaded logo as the one new documents get.
 *
 * Writes only the logo fields and the upload count, so any other branding a
 * later change adds is untouched. The stored file itself is never changed: an earlier logo stays
 * in the blob store for the documents that already show it.
 *
 * @returns The branding as it now stands.
 * @throws When the Firestore request fails, including a rules refusal.
 */
export const saveLogo = async (
  session: AuthSession,
  {
    logo,
    logoFile,
    uploads,
  }: {
    logo: BrandingLogo;
    logoFile: NonNullable<Branding["logoFile"]>;
    /** The window this upload counts in, from {@link nextUploadWindow}. */
    uploads: LogoUploadWindow;
  },
): Promise<AccountBranding> => {
  const now = new Date();

  await patchFirestoreDocument(
    brandingPath(session.user.uid),
    {
      logo: toBrandingLogoValue(logo),
      logoFile: toMapValue({
        name: toStringValue(logoFile.name),
        sizeBytes: toIntegerValue(logoFile.sizeBytes),
        uploadedAt: toTimestampValue(new Date(logoFile.uploadedAt)),
      }),
      updatedAt: toTimestampValue(now),
      uploads: toMapValue({
        count: toIntegerValue(uploads.count + 1),
        windowStartedAt: toTimestampValue(new Date(uploads.windowStartedAt)),
      }),
    },
    session.idToken,
    saveMask,
  );

  return { logo, logoFile, updatedAt: now.getTime() };
};

/**
 * Stops new documents getting a logo.
 *
 * One masked write that leaves `logo` and `logoFile` out of the body, which
 * removes them. Idempotent, and it never deletes the stored file, which
 * documents created earlier still show.
 *
 * @returns The branding as it now stands, with no logo.
 * @throws When the Firestore request fails.
 */
export const clearLogo = async (
  session: AuthSession,
): Promise<AccountBranding> => {
  const now = new Date();

  await patchFirestoreDocument(
    brandingPath(session.user.uid),
    { updatedAt: toTimestampValue(now) },
    session.idToken,
    clearMask,
  );

  return { updatedAt: now.getTime() };
};
