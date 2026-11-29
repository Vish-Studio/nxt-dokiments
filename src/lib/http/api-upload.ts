import { CSRF_COOKIE, CSRF_HEADER, readCookie } from "./api-fetch";

/** What {@link apiUpload} resolves to: the parts of a `Response` callers read. */
export interface UploadResponse {
  /** Parses the body as JSON; resolves to `null` when it isn't JSON. */
  json: () => Promise<unknown>;
  /** `true` for a 2xx status. */
  ok: boolean;
  status: number;
}

export interface ApiUploadInit {
  /** The multipart body; the browser sets its content type and boundary. */
  body: FormData;
  /** Defaults to `POST`. */
  method?: "POST" | "PUT";
  /**
   * Called as the body is sent, with the share sent so far from 0 to 100
   * (whole numbers). Not called when the browser can't measure the upload.
   */
  onProgress?: (percent: number) => void;
}

const send = (
  path: string,
  { body, method = "POST", onProgress }: ApiUploadInit,
  token: string | undefined,
) =>
  new Promise<UploadResponse>((resolve, reject) => {
    const request = new XMLHttpRequest();

    request.open(method, path);
    if (token !== undefined) request.setRequestHeader(CSRF_HEADER, token);

    request.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress?.(Math.round((event.loaded / event.total) * 100));
      }
    };
    request.onload = () => {
      const text = String(request.responseText ?? "");

      resolve({
        json: async () => {
          try {
            return JSON.parse(text) as unknown;
          } catch {
            return null;
          }
        },
        ok: request.status >= 200 && request.status < 300,
        status: request.status,
      });
    };
    request.onerror = () => reject(new TypeError("Network request failed"));
    request.onabort = () => reject(new TypeError("Network request aborted"));

    request.send(body);
  });

/**
 * Uploads a form to one of this site's `/api/*` routes, reporting progress,
 * which `fetch` cannot do for a request body. Use {@link apiFetch} for every
 * other call.
 *
 * Adds the CSRF token like `apiFetch`, and in the same one case (no token
 * cookie yet, a `403` that sets one) sends the body again, once, with it.
 *
 * Resolves for every HTTP status, including errors. Rejects only when the
 * request never completes (a network failure or an abort).
 *
 * @example
 * const form = new FormData();
 * form.append("file", file);
 * const response = await apiUpload("/api/branding/logo", {
 *   body: form,
 *   method: "PUT",
 *   onProgress: setProgress,
 * });
 */
export const apiUpload = async (
  path: string,
  init: ApiUploadInit,
): Promise<UploadResponse> => {
  const token = readCookie(CSRF_COOKIE);
  const response = await send(path, init, token);

  if (response.status !== 403 || token !== undefined) {
    return response;
  }

  const issued = readCookie(CSRF_COOKIE);
  return issued === undefined ? response : send(path, init, issued);
};
