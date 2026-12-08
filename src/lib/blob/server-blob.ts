import "server-only";

import {
  BlobServiceNotAvailable,
  BlobServiceRateLimited,
  BlobStoreSuspendedError,
  get,
  put,
} from "@vercel/blob";

import { UpstreamUnavailableError } from "@/lib/http/fetch-upstream";

import { resolveBlobBackend } from "./config";
import { readLocalBlob, writeLocalBlob } from "./local-blob";

/**
 * Turns the Blob SDK's "service is down, limited or suspended" failures into
 * {@link UpstreamUnavailableError}, which `handleApiError` answers with a
 * `503`. Everything else (a bad token, an existing path) is a real fault and
 * is rethrown as is. Messages stay generic, the original is kept as `cause`.
 */
const asUnavailable = (error: unknown): never => {
  if (
    error instanceof BlobServiceNotAvailable ||
    error instanceof BlobServiceRateLimited ||
    error instanceof BlobStoreSuspendedError
  ) {
    throw new UpstreamUnavailableError("Blob storage is unavailable.", {
      cause: error,
    });
  }

  throw error;
};

/**
 * Stores a new logo file in the private store for this environment (see
 * {@link resolveBlobBackend}). The only module that writes logo files, so
 * routes never import `@vercel/blob` directly.
 *
 * The path is never overwritten: each logo has a new random path, and a
 * clash is an error rather than a replacement. Callers check `hasBlobConfig()`
 * first and answer `503`; reaching here without a backend is a plain `Error`.
 *
 * @throws `UpstreamUnavailableError` when the store is down, rate limited or
 *   suspended. A plain `Error` for any other failure.
 *
 * @example
 * await writeBlob({ bytes, contentType: "image/png", path: "branding/u1/AbC...png" });
 */
export const writeBlob = async ({
  bytes,
  contentType,
  path,
}: {
  bytes: Uint8Array<ArrayBuffer>;
  contentType: string;
  path: string;
}): Promise<void> => {
  const backend = resolveBlobBackend();

  if (!backend) throw new Error("Blob storage is not configured.");
  if (backend.kind === "local") return writeLocalBlob(path, bytes);

  try {
    await put(path, Buffer.from(bytes), {
      access: "private",
      addRandomSuffix: false,
      allowOverwrite: false,
      contentType,
      token: backend.token,
    });
  } catch (error) {
    asUnavailable(error);
  }
};

/**
 * Reads a stored logo file. Needs no session: the `/logos` route serves it to
 * anyone holding a document that shows it, and the store itself stays private.
 *
 * @returns A response with the file as its body, or `null` when it doesn't
 *   exist (a reader can't tell that from "no such logo").
 * @throws `UpstreamUnavailableError` when the store is down, rate limited or
 *   suspended. A plain `Error` for any other failure.
 */
export const readBlob = async (path: string): Promise<Response | null> => {
  const backend = resolveBlobBackend();

  if (!backend) throw new Error("Blob storage is not configured.");

  if (backend.kind === "local") {
    const bytes = await readLocalBlob(path);

    return bytes ? new Response(Buffer.from(bytes)) : null;
  }

  try {
    const result = await get(path, {
      access: "private",
      token: backend.token,
    });

    return result?.statusCode === 200 ? new Response(result.stream) : null;
  } catch (error) {
    return asUnavailable(error);
  }
};
