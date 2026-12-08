import "server-only";

import { ApiError } from "@/lib/api/errors";

/** Admin requests one session may make in one window, on one server instance. */
export const ADMIN_RATE_LIMIT = 120;

/** The window the limit counts over, in milliseconds. */
export const ADMIN_RATE_WINDOW_MS = 60_000;

/** The most sessions tracked at once, so the counters cannot grow without bound. */
export const MAX_TRACKED_SESSIONS = 1000;

type Counter = { count: number; windowStart: number };

const counters = new Map<string, Counter>();

/**
 * Refuses an admin session that is making too many requests, with `429`.
 *
 * A fixed window per session, held in this server instance's memory. That makes
 * it a best-effort brake and not a security control: serverless runs several
 * instances, each counting on its own, so a determined caller gets more than
 * the limit overall. What it does stop is a stuck client or a loop hammering
 * the admin API and the Firestore reads behind it. The edge firewall rule in
 * `docs/rate-limiting.md` is the real limit for unauthenticated routes.
 *
 * Memory is bounded: when {@link MAX_TRACKED_SESSIONS} are tracked, expired
 * windows are dropped first and then the oldest entry.
 *
 * @param sessionKey - Who to count, normally the administrator's uid.
 * @param now - The current time in milliseconds; only tests pass it.
 * @throws `ApiError` with status `429` and `Retry-After` set to the seconds left
 *   in the window, once the session passes {@link ADMIN_RATE_LIMIT}.
 */
export const assertWithinAdminRateLimit = (
  sessionKey: string,
  now: number = Date.now(),
): void => {
  const current = counters.get(sessionKey);

  if (!current || now - current.windowStart >= ADMIN_RATE_WINDOW_MS) {
    if (counters.size >= MAX_TRACKED_SESSIONS) {
      for (const [key, counter] of counters) {
        if (now - counter.windowStart >= ADMIN_RATE_WINDOW_MS)
          counters.delete(key);
      }
      if (counters.size >= MAX_TRACKED_SESSIONS) {
        const oldest = counters.keys().next().value;
        if (oldest !== undefined) counters.delete(oldest);
      }
    }

    counters.set(sessionKey, { count: 1, windowStart: now });
    return;
  }

  if (current.count >= ADMIN_RATE_LIMIT) {
    throw new ApiError(
      429,
      "Too many requests. Please wait a moment and try again.",
      {
        retryAfterSeconds: Math.max(
          1,
          Math.ceil((current.windowStart + ADMIN_RATE_WINDOW_MS - now) / 1000),
        ),
      },
    );
  }

  current.count += 1;
};

/** Forgets every counter. For tests. */
export const resetAdminRateLimit = (): void => {
  counters.clear();
};
