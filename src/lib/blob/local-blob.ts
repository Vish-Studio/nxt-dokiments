import "server-only";

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { LOCAL_BLOB_DIR } from "./config";

/**
 * Resolves a blob path to a file inside {@link LOCAL_BLOB_DIR}. Callers only
 * pass paths built by `logoObjectPath`, but a path that escapes the folder is
 * refused anyway, because this writes to the real disk.
 */
const fileFor = (blobPath: string) => {
  // The folder is written at run time, so nothing in it ships with the build.
  // Without the ignore, Turbopack traces the whole project into the server
  // bundle because of this dynamic path.
  const root = path.resolve(
    /*turbopackIgnore: true*/ process.cwd(),
    LOCAL_BLOB_DIR,
  );
  const file = path.resolve(root, blobPath);

  if (!file.startsWith(root + path.sep)) {
    throw new Error("Blob path is outside the local blob folder.");
  }

  return file;
};

/**
 * Writes a file to the local blob folder. Like the Vercel store it never
 * overwrites: an existing path is an error, so a logo can't be replaced
 * through a reused name.
 *
 * @throws A plain `Error` when the path already exists or can't be written.
 */
export const writeLocalBlob = async (
  blobPath: string,
  bytes: Uint8Array,
): Promise<void> => {
  const file = fileFor(blobPath);

  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, bytes, { flag: "wx" });
};

/** Reads a file from the local blob folder, or `null` when it doesn't exist. */
export const readLocalBlob = async (
  blobPath: string,
): Promise<Uint8Array | null> => {
  try {
    return await readFile(fileFor(blobPath));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;

    throw error;
  }
};
