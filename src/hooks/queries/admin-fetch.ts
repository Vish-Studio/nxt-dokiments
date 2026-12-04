import { apiFetch } from "@/lib/http/api-fetch";
import { UnauthorizedError } from "@/lib/query/unauthorized-error";

/**
 * Admin data changes slowly and every read costs a full-collection scan, so
 * results stay fresh for a minute and are not refetched on window focus. The
 * banner's refresh button still refetches on demand.
 */
export const ADMIN_STALE_MS = 60_000;

/**
 * GETs an `/api/admin` route and returns one field of its JSON body.
 *
 * @throws `UnauthorizedError` on 401 so the shared auth handling signs the user out.
 * @throws An `Error` with `fallback` as its message on any other failure; the
 *   route's own text is not shown, because a 404 here means "not an admin".
 */
export const fetchAdmin = async <T>(
  path: string,
  field: string,
  fallback: string,
): Promise<T> => {
  const response = await apiFetch(path);

  if (response.status === 401) {
    throw new UnauthorizedError();
  }

  if (!response.ok) {
    throw new Error(fallback);
  }

  const data = (await response.json()) as Record<string, T>;
  return data[field];
};

/**
 * Sends a JSON body to an `/api/admin` route and returns one field of the reply,
 * through `apiFetch` so the CSRF token goes with it.
 *
 * @throws `UnauthorizedError` on 401.
 * @throws An `Error` carrying the route's own user-safe message (or `fallback`)
 *   otherwise, so a 409 such as "already sent" reaches the toast as written.
 */
export const writeAdmin = async <T>(
  path: string,
  method: "POST" | "PUT",
  body: unknown,
  field: string,
  fallback: string,
): Promise<T> => {
  const response = await apiFetch(path, {
    body: body === undefined ? undefined : JSON.stringify(body),
    headers:
      body === undefined ? undefined : { "Content-Type": "application/json" },
    method,
  });

  if (response.status === 401) {
    throw new UnauthorizedError();
  }

  const data = (await response.json().catch(() => ({}))) as Record<
    string,
    unknown
  >;

  if (!response.ok) {
    throw new Error(typeof data.error === "string" ? data.error : fallback);
  }

  return data[field] as T;
};
