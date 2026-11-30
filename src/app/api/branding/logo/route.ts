import { randomBytes } from "node:crypto";

import { ApiError } from "@/lib/api/errors";
import { withSession } from "@/lib/api/with-session";
import {
  checkLogoFile,
  LOGO_MAX_BYTES,
  type LogoRefusal,
} from "@/lib/branding/logo-file";
import {
  extensionFor,
  logoObjectPath,
  logoUrlFor,
} from "@/lib/branding/logo-paths";
import { logoRefusalCopy } from "@/lib/branding/logo-refusal";
import {
  assertBrandingEnabled,
  assertStorageConfigured,
} from "@/lib/branding/server-guard";
import {
  clearLogo,
  getLogoUploadWindow,
  LOGO_UPLOADS_PER_WINDOW,
  nextUploadWindow,
  saveLogo,
} from "@/lib/firebase/server-branding";
import { uploadStorageObject } from "@/lib/firebase/server-storage";

/**
 * Room for the multipart boundary and headers around the file, so a body is
 * only refused before it is read when the file inside it must be too large.
 */
const MULTIPART_OVERHEAD_BYTES = 64 * 1024;

const refusalStatus: Record<LogoRefusal["reason"], number> = {
  svg: 415,
  tooLarge: 413,
  tooManyPixels: 422,
  type: 415,
  unreadable: 422,
};

/** A refused file, with the words the Settings card shows for it. */
const refuse = (refusal: LogoRefusal) =>
  Response.json(
    { error: logoRefusalCopy(refusal).title, refusal },
    { status: refusalStatus[refusal.reason] },
  );

/**
 * `PUT /api/branding/logo`
 *
 * Replaces the signed-in user's logo with an uploaded file. The body is
 * `multipart/form-data` with one `file` part. The file's real type and pixel
 * size are read from its bytes (the declared type and the file name are
 * ignored) with the same checks the browser runs, then it is stored under a
 * new random name in the user's Storage folder and recorded as the logo new
 * documents get. The previous logo's file is kept, because documents created
 * with it still show it.
 *
 * The file is stored before it is recorded, so a failed upload never leaves
 * a logo pointing at nothing, and the previous logo stays in place. A failed
 * record write after a successful upload leaves an unused file behind, which
 * is harmless. The file name is never logged.
 *
 * An account may upload 20 logos an hour. Files are never deleted (documents
 * may show them), so the limit is what stops a script filling Storage.
 *
 * @returns `{ branding: AccountBranding }` with status `200`.
 * @returns `{ error: string }` with status `400` when the body isn't multipart or has no file.
 * @returns `{ error: string }` with status `401` when no session is present.
 * @returns `{ error: string }` with status `404` while branding is switched off.
 * @returns `{ error, refusal }` with status `413` for a file over 1 MB.
 * @returns `{ error, refusal }` with status `415` for an SVG or another type that isn't PNG, JPEG or WebP.
 * @returns `{ error, refusal }` with status `422` for a side over 2,000 px or a file that isn't a readable image.
 * @returns `{ error: string }` with status `403` when the Storage rules refuse the upload.
 * @returns `{ error: string }` with status `429` after 20 uploads in the current hour.
 * @returns `{ error: string }` with status `500` when Storage or the record write fails unexpectedly.
 * @returns `{ error: string }` with status `503` when Storage isn't configured or can't be reached.
 */
export const PUT = withSession(async (request, _context, session) => {
  assertBrandingEnabled();
  assertStorageConfigured();

  const declaredLength = Number(request.headers.get("content-length"));

  // Refuse before reading the body when the request alone is too big. The
  // size reported is the request's, which is within 64 KB of the file's.
  if (declaredLength > LOGO_MAX_BYTES + MULTIPART_OVERHEAD_BYTES) {
    return refuse({ reason: "tooLarge", size: declaredLength });
  }

  const uploads = nextUploadWindow(
    await getLogoUploadWindow(session),
    Date.now(),
  );

  if (uploads.count >= LOGO_UPLOADS_PER_WINDOW) {
    throw new ApiError(
      429,
      "You've changed your logo many times in the last hour. Try again later.",
    );
  }

  let file: FormDataEntryValue | null;

  try {
    file = (await request.formData()).get("file");
  } catch {
    throw new ApiError(400, "Upload a logo file.");
  }

  if (!(file instanceof Blob)) {
    throw new ApiError(400, "Upload a logo file.");
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const check = checkLogoFile({ bytes, size: bytes.byteLength });

  if (!check.ok) return refuse(check.refusal);

  const { contentType, height, width } = check.facts;
  const path = logoObjectPath(
    session.user.uid,
    randomBytes(16).toString("base64url"),
    extensionFor(contentType),
  );
  const name =
    (file instanceof File ? file.name : "").trim().slice(0, 200) || "logo";

  await uploadStorageObject({ bytes, contentType, path }, session.idToken);

  const branding = await saveLogo(session, {
    logo: { contentType, height, path, url: logoUrlFor(path), width },
    logoFile: { name, sizeBytes: bytes.byteLength, uploadedAt: Date.now() },
    uploads,
  });

  return Response.json({ branding });
});

/**
 * `DELETE /api/branding/logo`
 *
 * Stops new documents getting a logo. Idempotent: it succeeds when there is
 * no logo. The stored file is never deleted, because documents created with
 * it still show it.
 *
 * @returns `{ branding: AccountBranding }` (with no logo) with status `200`.
 * @returns `{ error: string }` with status `401` when no session is present.
 * @returns `{ error: string }` with status `404` while branding is switched off.
 */
export const DELETE = withSession(async (_request, _context, session) => {
  assertBrandingEnabled();

  return Response.json({ branding: await clearLogo(session) });
});
