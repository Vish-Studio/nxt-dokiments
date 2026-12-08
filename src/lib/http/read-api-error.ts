/** Shown when a request is refused with `429` and no wait time is known. */
export const TOO_MANY_REQUESTS_MESSAGE =
  "Too many attempts. Please try again in a minute.";

/**
 * The message to show for a failed `/api/*` response.
 *
 * A `429` can come from this app or from the edge firewall, whose block page is
 * not JSON, so reading `response.json()` first would throw a confusing parse
 * error. A `429` therefore gets a fixed, friendly message, using `Retry-After`
 * (in seconds) for the wait when it is present. Any other failure uses the
 * JSON `error` field the routes send, then `fallback`.
 *
 * Never throws. Read it once: it consumes the body.
 *
 * @param response - A response with `ok === false`.
 * @param fallback - Used when the body has no usable `error`.
 *
 * @example
 * if (!res.ok) throw new Error(await readApiError(res, "Unable to sign in."));
 */
export const readApiError = async (
  response: Response,
  fallback: string,
): Promise<string> => {
  if (response.status === 429) {
    const seconds = Number(response.headers.get("Retry-After"));

    if (Number.isFinite(seconds) && seconds > 0) {
      const minutes = Math.ceil(seconds / 60);

      return `Too many attempts. Please try again in ${minutes} ${minutes === 1 ? "minute" : "minutes"}.`;
    }

    return TOO_MANY_REQUESTS_MESSAGE;
  }

  const data = (await response.json().catch(() => null)) as {
    error?: unknown;
  } | null;

  return typeof data?.error === "string" && data.error ? data.error : fallback;
};
