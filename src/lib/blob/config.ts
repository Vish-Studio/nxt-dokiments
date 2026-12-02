import "server-only";

/**
 * Where logo files are stored for this process.
 *
 * - `vercel`: a private Vercel Blob store, reached with `token`.
 * - `local`: a folder on disk, for development only. See {@link LOCAL_BLOB_DIR}.
 */
export type BlobBackend = { kind: "local" } | { kind: "vercel"; token: string };

/** The folder, relative to the working directory, the local backend writes to. Gitignored. */
export const LOCAL_BLOB_DIR = ".local-blobs";

/**
 * Picks the storage backend from the environment.
 *
 * Vercel gives every store its own token variable, and one project holds two
 * stores, so the deployment environment decides which one is read:
 *
 * - Production uses `BLOB_READ_WRITE_TOKEN`.
 * - Preview (staging) uses `STAGING_BLOB_READ_WRITE_TOKEN`, so a preview can
 *   never reach the production store even if both variables were exposed.
 * - Outside Vercel, and never in a production build, files go to
 *   {@link LOCAL_BLOB_DIR}, which is what makes local development work offline
 *   next to the Firebase emulators. The tokens are deliberately ignored there,
 *   so a pulled `.env.local` can't make local uploads reach a real store.
 *
 * @returns The backend, or `null` when none applies (a Vercel deployment
 *   without its token, or a production build outside Vercel). Callers answer a
 *   clean `503` for `null` rather than silently falling back to the disk.
 *
 * @example
 * resolveBlobBackend({ VERCEL_ENV: "preview", STAGING_BLOB_READ_WRITE_TOKEN: "t" });
 * // { kind: "vercel", token: "t" }
 */
export const resolveBlobBackend = (
  env: Record<string, string | undefined> = process.env,
): BlobBackend | null => {
  const deployment = env.VERCEL_ENV;

  if (deployment === "production" || deployment === "preview") {
    const token =
      deployment === "production"
        ? env.BLOB_READ_WRITE_TOKEN
        : env.STAGING_BLOB_READ_WRITE_TOKEN;

    return token?.trim() ? { kind: "vercel", token: token.trim() } : null;
  }

  return env.NODE_ENV === "production" ? null : { kind: "local" };
};

/** `true` when logo files can be stored and read. See {@link resolveBlobBackend}. */
export const hasBlobConfig = () => resolveBlobBackend() !== null;
