import "server-only";

import { after } from "next/server";

import { isSuperadmin } from "@/lib/admin/access";
import { adminPortalEnabled } from "@/lib/admin/feature-flag";
import { ApiError, handleApiError } from "@/lib/api/errors";
import { assertWithinAdminRateLimit } from "@/lib/api/admin-rate-limit";
import { assertSameOrigin } from "@/lib/api/same-origin";
import { type AuthenticatedSession, withSession } from "@/lib/api/with-session";
import { recordAdminAction } from "@/lib/firebase/server-admin-audit";
import {
  getFirestoreDocument,
  readString,
} from "@/lib/firebase/server-firestore";

/**
 * Wraps an `/api/admin` Route Handler so only a superadmin can call it.
 *
 * Builds on `withSession` (sign-in, expiry, token refresh, error handling),
 * then re-reads the caller's role from `users/{uid}` instead of trusting the
 * copy in the session cookie, which can be up to an hour old: an
 * administrator whose role was removed loses access on their next request.
 *
 * While the portal is switched off ({@link adminPortalEnabled}) it answers
 * `404` before reading the session, for every caller.
 *
 * Refuses with `404`, not `403`, so the admin API does not confirm it exists
 * to a customer who probes it. `firestore.rules` still checks the role on every
 * read, as the second gate.
 *
 * Every request that passes both checks is recorded in the audit log, see
 * {@link recordAdminAction}.
 *
 * Requests that change data (anything but `GET`, `HEAD`, `OPTIONS`) must also
 * come from this site's own origin, see {@link assertSameOrigin}; others get `403`.
 *
 * A session making more than {@link ADMIN_RATE_LIMIT} calls a minute on one
 * server instance gets `429` with `Retry-After`, before any Firestore read; see
 * {@link assertWithinAdminRateLimit} for why that is a brake, not a security limit.
 *
 * @example
 * export const GET = withSuperadmin(async (_request, _context, session) =>
 *   Response.json({ accounts: await listUserAccounts(session.idToken) }),
 * );
 *
 * @param handler - Route logic, called with the same arguments as `withSession` gives.
 * @returns A Route Handler for `export const GET = withSuperadmin(...)`.
 */
export const withSuperadmin = <TContext = unknown>(
  handler: (
    request: Request,
    context: TContext,
    session: AuthenticatedSession,
  ) => Promise<Response>,
) => {
  const guarded = withSession<TContext>(async (request, context, session) => {
    if (!isSuperadmin(session.user)) {
      throw new ApiError(404, "Not found.");
    }

    // Before the profile read below, so a runaway client is stopped without
    // spending a Firestore read on every refused call.
    assertWithinAdminRateLimit(session.user.uid);

    const profile = await getFirestoreDocument(
      `users/${session.user.uid}`,
      session.idToken,
    );
    const role = readString(profile?.fields?.role);

    if (role !== "superadmin") {
      throw new ApiError(404, "Not found.");
    }

    assertSameOrigin(request);

    // After the response, so a slow or failed audit write never delays or
    // fails the request. Scheduled before the handler runs, so an attempt that
    // ends in an error is still on record.
    after(() => recordAdminAction(request, session));

    return handler(request, context, session);
  });

  return async (request: Request, context: TContext) =>
    adminPortalEnabled
      ? guarded(request, context)
      : handleApiError(new ApiError(404, "Not found."));
};
