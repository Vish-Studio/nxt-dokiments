/**
 * `fetch` for the browser's calls to this site's own `/api/*` routes. It sends
 * the CSRF token the Java API asks for, so the calls keep working once `/api`
 * is routed there (see `docs/java-api.md`).
 *
 * The Java API (Spring Security's single-page-app setup) refuses a request that
 * changes something unless the `X-XSRF-TOKEN` header repeats the readable
 * `XSRF-TOKEN` cookie it set. Another site can make the browser send the
 * cookie, but can't read it to copy it into a header, which is what makes this
 * a defence. This app's own routes never set that cookie and ignore the header,
 * so for them nothing changes: no header, and no extra request.
 */

/** The readable cookie the Java API keeps the CSRF token in. */
export const CSRF_COOKIE = "XSRF-TOKEN";

/** The header the Java API expects the token back in. */
export const CSRF_HEADER = "X-XSRF-TOKEN";

/** Methods that change nothing, which need no token. */
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * A cookie's value from `document.cookie`, or `undefined` when it isn't set or
 * there is no document (server rendering, tests).
 */
export const readCookie = (name: string): string | undefined => {
  if (typeof document === "undefined") {
    return undefined;
  }
  const prefix = `${name}=`;
  const entry = document.cookie
    .split("; ")
    .find((cookie) => cookie.startsWith(prefix));
  return entry === undefined
    ? undefined
    : decodeURIComponent(entry.slice(prefix.length));
};

/** `init` with the token header added, keeping every other header. */
const withToken = (init: RequestInit, token: string): RequestInit => {
  const headers = new Headers(init.headers);
  headers.set(CSRF_HEADER, token);
  return { ...init, headers };
};

/**
 * Calls one of this site's `/api/*` routes, like `fetch`, adding the CSRF
 * token to every request that can change something.
 *
 * A browser that has never received the token cookie (a first visit straight
 * to the sign-in page, say) sends its first change without it. The Java API
 * answers `403` and sets the cookie on that same answer, so in that one case
 * the request is sent again, once, with the new token. A `403` for any other
 * reason, or from this app's own routes, is returned as it is.
 *
 * Bodies are sent again on that retry, so pass them as strings (as every call
 * here does with `JSON.stringify`), not as a stream.
 *
 * Never throws beyond what `fetch` throws.
 *
 * @example
 * const response = await apiFetch("/api/clients", {
 *   body: JSON.stringify(client),
 *   headers: { "Content-Type": "application/json" },
 *   method: "POST",
 * });
 */
export const apiFetch = async (
  path: string,
  init: RequestInit = {},
): Promise<Response> => {
  const method = (init.method ?? "GET").toUpperCase();
  if (SAFE_METHODS.has(method)) {
    return fetch(path, init);
  }

  const token = readCookie(CSRF_COOKIE);
  const response = await fetch(
    path,
    token === undefined ? init : withToken(init, token),
  );
  if (response.status !== 403 || token !== undefined) {
    return response;
  }

  const issued = readCookie(CSRF_COOKIE);
  return issued === undefined ? response : fetch(path, withToken(init, issued));
};
