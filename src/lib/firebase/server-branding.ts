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
import type { AccountBranding } from "@/types/branding";

/**
 * Where a user's branding lives: one record per account, at a fixed ID, so
 * reading it needs no query and writing it needs no read first.
 */
const brandingPath = (uid: string) => `users/${uid}/branding/profile`;

/** The fields every logo write replaces, so a field left out is removed. */
const logoMask = ["logo", "logoFile", "updatedAt"];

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
 * @returns The logo, or `undefined` when the field is absent or doesn't match
 *   the logo schema. A malformed logo is dropped rather than drawn, so a bad
 *   record can never put an unexpected URL into a document.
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

  return parsed.success ? parsed.data : undefined;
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
 * Writes only the logo fields, so any other branding a later change adds is
 * untouched. The stored file itself is never changed: an earlier logo stays
 * in Storage for the documents that already show it.
 *
 * @returns The branding as it now stands.
 * @throws When the Firestore request fails, including a rules refusal.
 */
export const saveLogo = async (
  session: AuthSession,
  {
    logo,
    logoFile,
  }: { logo: BrandingLogo; logoFile: NonNullable<Branding["logoFile"]> },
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
    },
    session.idToken,
    logoMask,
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
    logoMask,
  );

  return { updatedAt: now.getTime() };
};
