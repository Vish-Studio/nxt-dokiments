/**
 * Routing `/api/*` to the Java API (`dokiments-api`) instead of this app's own
 * route handlers, behind a flag. See `docs/java-api.md`.
 *
 * The Java API answers the same paths with the same bodies, so pages and hooks
 * don't change: a rewrite in `next.config.ts` forwards the request, cookies and
 * body included, and the browser still only talks to this site. Two settings
 * control it, read by both `next.config.ts` (build time) and `src/proxy.ts`
 * (request time), so they always agree:
 *
 * - `API_ORIGIN`: the Java API's address. Unset, nothing is forwarded.
 * - `JAVA_API_FOR_EVERYONE`: `"true"` forwards every request. Otherwise only
 *   requests from a browser carrying the {@link JAVA_API_COOKIE} cookie with the
 *   value `on`, set by hand while trying the Java API out.
 *
 * Plain TypeScript with no Next.js or server imports, because `next.config.ts`
 * loads it before the app is built.
 */

/**
 * The cookie that opts one browser into the Java API while
 * `JAVA_API_FOR_EVERYONE` is off. Its value must be `on`. Set by hand in the
 * browser's developer tools; nothing in the app sets it.
 */
export const JAVA_API_COOKIE = "dokiments-java-api";

/** The value {@link JAVA_API_COOKIE} must have. */
export const JAVA_API_COOKIE_VALUE = "on";

/**
 * The settings routing depends on, as read from `process.env`, which is why
 * any other variable may be present too.
 */
export interface JavaApiEnv {
  [name: string]: string | undefined;
  /** The Java API's origin, such as `https://dokiments-api-abc.a.run.app`. */
  API_ORIGIN?: string;
  /** `"true"` to forward every request, not only flagged browsers. */
  JAVA_API_FOR_EVERYONE?: string;
}

/** One rewrite entry, in the shape `next.config.ts`'s `rewrites()` returns. */
export interface JavaApiRewrite {
  source: string;
  destination: string;
  has?: { type: "cookie"; key: string; value: string }[];
}

/**
 * The Java API's origin, without a trailing slash, or `null` when routing is
 * off.
 *
 * Throws when `API_ORIGIN` is set but isn't an `https://` address (or `http://`
 * on `localhost`, for local testing), so a typo fails the build instead of
 * sending traffic somewhere unexpected.
 *
 * @example
 * javaApiOrigin({ API_ORIGIN: "https://api.example.com/" });
 * // "https://api.example.com"
 */
export const javaApiOrigin = (env: JavaApiEnv): string | null => {
  const value = env.API_ORIGIN?.trim();
  if (!value) {
    return null;
  }
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`API_ORIGIN must be an absolute URL, got "${value}".`);
  }
  const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  if (url.protocol !== "https:" && !(local && url.protocol === "http:")) {
    throw new Error(
      `API_ORIGIN must use https:// (http:// only on localhost), got "${value}".`,
    );
  }
  if (url.pathname !== "/" || url.search || url.hash) {
    throw new Error(
      `API_ORIGIN must be an origin only, without a path, got "${value}".`,
    );
  }
  return url.origin;
};

/** Whether `JAVA_API_FOR_EVERYONE` forwards every request. */
const forEveryone = (env: JavaApiEnv): boolean =>
  env.JAVA_API_FOR_EVERYONE?.trim() === "true";

/**
 * The rewrites for `next.config.ts`: none while `API_ORIGIN` is unset,
 * otherwise one `beforeFiles` rewrite of `/api/*` to the Java API, limited to
 * flagged browsers unless `JAVA_API_FOR_EVERYONE` is `"true"`.
 *
 * `beforeFiles`, because ordinary rewrites only apply when no route matches,
 * and this app's own `app/api/*` handlers would always win.
 */
export const javaApiRewrites = (
  env: JavaApiEnv,
): { beforeFiles: JavaApiRewrite[] } => {
  const origin = javaApiOrigin(env);
  if (origin === null) {
    return { beforeFiles: [] };
  }
  const rewrite: JavaApiRewrite = {
    source: "/api/:path*",
    destination: `${origin}/api/:path*`,
  };
  if (!forEveryone(env)) {
    rewrite.has = [
      { type: "cookie", key: JAVA_API_COOKIE, value: JAVA_API_COOKIE_VALUE },
    ];
  }
  return { beforeFiles: [rewrite] };
};

/**
 * Whether a request is served by the Java API, by the same rule as
 * {@link javaApiRewrites}.
 *
 * @param readCookie - Returns a cookie's value from the request, or
 *   `undefined`.
 */
export const usesJavaApi = (
  env: JavaApiEnv,
  readCookie: (name: string) => string | undefined,
): boolean =>
  javaApiOrigin(env) !== null &&
  (forEveryone(env) || readCookie(JAVA_API_COOKIE) === JAVA_API_COOKIE_VALUE);

/**
 * What the route guard can tell about a Java API session from its cookies.
 *
 * The Java API keeps the session itself in Redis, behind the HttpOnly
 * `dokiments-session` cookie, which here holds only an ID that can't be read.
 * So this is an optimistic check, like the guard's check of this app's own
 * session: a session cookie with a readable expiry still in the future counts
 * as signed in, and every API call checks the session for real.
 *
 * - `signedIn`: a session cookie, and an expiry in the future.
 * - `expired`: a session cookie whose expiry has passed, so the sign-in page
 *   can say so.
 * - `signedOut`: no session cookie, or no readable expiry next to it.
 *
 * @param sessionCookie - The `dokiments-session` cookie's value, if any.
 * @param expiryCookie - The `dokiments-session-expiry` cookie's value: the
 *   session's end in epoch milliseconds, as the Java API sets it.
 * @param now - The current time in epoch milliseconds.
 */
export const javaApiSessionState = (
  sessionCookie: string | undefined,
  expiryCookie: string | undefined,
  now: number,
): "signedIn" | "expired" | "signedOut" => {
  if (!sessionCookie) {
    return "signedOut";
  }
  const expiresAt = Number(expiryCookie);
  if (!expiryCookie || !Number.isFinite(expiresAt)) {
    return "signedOut";
  }
  return expiresAt > now ? "signedIn" : "expired";
};
