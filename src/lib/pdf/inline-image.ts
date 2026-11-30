import { logoContentTypes } from "@/lib/branding/logo-file";
import { isRenderableLogoSrc } from "@/lib/branding/logo-paths";
import { apiFetch } from "@/lib/http/api-fetch";

export interface InlineImageOptions {
  /**
   * Proves the bytes are an image the browser can draw. Defaults to
   * `createImageBitmap` where the browser has it; tests inject their own.
   */
  decode?: (blob: Blob) => Promise<void>;
  /** Fetches the image. Defaults to {@link apiFetch}. */
  fetcher?: (path: string) => Promise<Response>;
}

const defaultDecode = async (blob: Blob) => {
  if (typeof createImageBitmap !== "function") return;

  const bitmap = await createImageBitmap(blob);
  bitmap.close();
};

/** Base64 of some bytes, in chunks so a large image never overflows the call stack. */
const toBase64 = (bytes: Uint8Array) => {
  let binary = "";

  for (let index = 0; index < bytes.length; index += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  }

  return btoa(binary);
};

/**
 * Turns a stored logo into an inline `data:` URL, so the PDF capture never
 * fetches it. html-to-image fetches every `<img>` it captures, and one failed
 * fetch fails the whole export; an inline image cannot fail that way.
 *
 * Only a same-origin `/logos/...` URL is fetched, and only a PNG, JPEG or
 * WebP response is accepted, whatever the response's body is.
 *
 * Never throws: any failure (another site's URL, a missing file, a network
 * error, an unaccepted type, bytes that don't decode) returns `null`, and the
 * caller exports the document without its logo.
 *
 * @example
 * const src = await inlineImage(logo.url);
 * // "data:image/png;base64,iVBORw0..." or null
 */
export const inlineImage = async (
  url: string,
  { decode = defaultDecode, fetcher = apiFetch }: InlineImageOptions = {},
): Promise<string | null> => {
  if (!url.startsWith("/logos/") || !isRenderableLogoSrc(url)) return null;

  try {
    const response = await fetcher(url);
    const contentType = response.headers
      .get("content-type")
      ?.split(";")[0]
      .trim()
      .toLowerCase();

    if (
      !response.ok ||
      !(logoContentTypes as readonly string[]).includes(contentType ?? "")
    ) {
      return null;
    }

    const blob = await response.blob();
    await decode(blob);

    const src = `data:${contentType};base64,${toBase64(new Uint8Array(await blob.arrayBuffer()))}`;

    return isRenderableLogoSrc(src) ? src : null;
  } catch {
    return null;
  }
};
