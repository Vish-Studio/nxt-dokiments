import "server-only";

import { ApiError } from "@/lib/api/errors";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Refuses a request that changes data unless the browser says it came from
 * this site.
 *
 * The session cookie is `SameSite=Lax`, which already keeps it off cross-site
 * POSTs. This is the second layer: browsers always send `Origin` on a
 * state-changing request, so a missing or foreign one means the call did not
 * come from our own pages. Reads (`GET`, `HEAD`, `OPTIONS`) are never checked.
 *
 * The host is compared against `X-Forwarded-Host` first, then `Host`, because
 * behind a proxy `request.url` can carry an internal address.
 *
 * @param request - The incoming request.
 * @throws `ApiError` with status `403` when the method changes data and
 *   `Origin` is missing, malformed or points at another host.
 */
export const assertSameOrigin = (request: Request): void => {
  if (SAFE_METHODS.has(request.method.toUpperCase())) return;

  const origin = request.headers.get("origin");
  const host =
    request.headers.get("x-forwarded-host") ??
    request.headers.get("host") ??
    new URL(request.url).host;

  try {
    if (origin && new URL(origin).host === host) return;
  } catch {
    // A malformed Origin is refused below, like a foreign one.
  }

  throw new ApiError(403, "Forbidden.");
};
