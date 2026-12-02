import { handleApiError } from "@/lib/api/errors";
import { hasBlobConfig } from "@/lib/blob/config";
import { readBlob } from "@/lib/blob/server-blob";
import { parseLogoAssetParams } from "@/lib/branding/logo-paths";

interface Context {
  params: Promise<{ file: string; uid: string }>;
}

const notFound = () => new Response("Not found.", { status: 404 });

/**
 * `GET /logos/:uid/:file`
 *
 * Serves a stored logo from this site, so documents, shared copies and the
 * PDF export (which can only capture same-origin images) can all show it.
 *
 * Needs no session: a logo is printed on the documents its owner sends, so
 * anyone holding one of them may load it, and its random file name is what
 * keeps it private. It deliberately ignores the branding feature flag, so
 * documents keep their logo when the flag is off. It lives outside `/api`
 * because the URL is frozen into documents and must keep working whichever
 * backend serves `/api`.
 *
 * Stored logos never change, so they are cached for a year. The type comes
 * from the file name's extension (which the upload derived from the file's
 * own bytes), never from the store, and the response may not be sniffed or run.
 *
 * @returns The image with status `200`.
 * @returns Status `404` for a malformed path (checked before the store is
 *   asked), a logo that doesn't exist, or when no blob store is configured.
 * @returns `{ error: string }` with status `500` when the store fails unexpectedly.
 * @returns `{ error: string }` with status `503` when the store can't be reached.
 */
export const GET = async (_request: Request, { params }: Context) => {
  const asset = parseLogoAssetParams(await params);

  if (!asset || !hasBlobConfig()) return notFound();

  try {
    const stored = await readBlob(asset.path);

    if (!stored) return notFound();

    return new Response(stored.body, {
      headers: {
        "Cache-Control": "public, max-age=31536000, immutable",
        "Content-Disposition": "inline",
        "Content-Security-Policy": "default-src 'none'",
        "Content-Type": asset.contentType,
        "X-Content-Type-Options": "nosniff",
        "X-Robots-Tag": "noindex",
      },
      status: 200,
    });
  } catch (error) {
    return handleApiError(error);
  }
};
