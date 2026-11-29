import "server-only";

import { ApiError } from "@/lib/api/errors";
import { fetchUpstream } from "@/lib/http/fetch-upstream";

import { resolveFirebaseEndpoints } from "./endpoints";
import { serverFirebaseConfig } from "./server-config";

/** The bucket's objects endpoint, for example `.../v0/b/my-project.firebasestorage.app/o`. */
const objectsUrl = () =>
  `${resolveFirebaseEndpoints().storage}/b/${encodeURIComponent(serverFirebaseConfig.storageBucket)}/o`;

/**
 * Stores a new file in Cloud Storage as the signed-in user, so the Storage
 * rules judge the upload against that user's ID.
 *
 * A simple upload: the object name in the query, the type in `Content-Type`
 * and the raw bytes as the body, with the token as `Authorization: Firebase
 * {idToken}`, the way the Firebase client SDK sends it. The rules refuse
 * overwriting an object that exists, so each logo must have a new path.
 *
 * @throws `ApiError(401)` when Storage rejects the token; `ApiError(403)`
 *   when the rules refuse the upload (wrong owner, type, size or an existing
 *   path); a plain `Error` for any other failure. Messages never include
 *   Storage's own text.
 * @throws `UpstreamUnavailableError` when Storage could not be reached.
 *
 * @example
 * await uploadStorageObject({ bytes, contentType: "image/png", path: "branding/u1/AbC...png" }, session.idToken);
 */
export const uploadStorageObject = async (
  {
    bytes,
    contentType,
    path,
  }: { bytes: Uint8Array<ArrayBuffer>; contentType: string; path: string },
  idToken: string,
): Promise<void> => {
  const response = await fetchUpstream(
    `${objectsUrl()}?name=${encodeURIComponent(path)}`,
    {
      body: bytes,
      headers: {
        Authorization: `Firebase ${idToken}`,
        "Content-Type": contentType,
      },
      method: "POST",
    },
  );

  if (response.ok) return;
  if (response.status === 401) throw new ApiError(401, "Unauthorised.");
  if (response.status === 403) {
    throw new ApiError(403, "That logo couldn't be stored.");
  }

  throw new Error(`Storage upload failed with status ${response.status}.`);
};

/**
 * Reads a stored file without signing in. The Storage rules allow reading a
 * logo by its exact path, so no token is needed, which is what lets anyone
 * who received a document load its logo.
 *
 * @returns The Storage response with the file as its body, or `null` when the
 *   file doesn't exist or the rules refuse it (both are "no such logo" to a
 *   reader).
 * @throws A plain `Error` for any other failure, and
 *   `UpstreamUnavailableError` when Storage could not be reached.
 */
export const readStorageObject = async (
  path: string,
): Promise<Response | null> => {
  const response = await fetchUpstream(
    `${objectsUrl()}/${encodeURIComponent(path)}?alt=media`,
    { method: "GET" },
  );

  if (response.ok) return response;
  if (response.status === 403 || response.status === 404) return null;

  throw new Error(`Storage read failed with status ${response.status}.`);
};
