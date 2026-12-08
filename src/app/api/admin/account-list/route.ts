import { z } from "zod";

import { parseQuery } from "@/lib/api/validate";
import { withSuperadmin } from "@/lib/api/with-superadmin";
import { listAccountPage } from "@/lib/firebase/server-admin-portal";

/** Firebase UIDs are 1–128 URL-safe characters. */
const UID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

const querySchema = z
  .object({
    afterCreatedAt: z.iso.datetime().optional(),
    afterUid: z.string().regex(UID_PATTERN).optional(),
  })
  .refine(
    (query) =>
      (query.afterCreatedAt === undefined) === (query.afterUid === undefined),
    { message: "A cursor needs both afterCreatedAt and afterUid." },
  );

/**
 * `GET /api/admin/account-list`
 * `GET /api/admin/account-list?afterCreatedAt={iso}&afterUid={uid}`
 *
 * One page of accounts for the admin Users list, newest first, 50 at a time.
 * Pass the previous page's `nextCursor` as `afterCreatedAt` and `afterUid` for
 * the next page. The first page also carries `total`, every account counted by
 * Firestore.
 *
 * @returns `{ page: AdminAccountPage }`.
 * @returns `{ error: string }` with status `400` for a malformed or half-given cursor.
 * @returns `{ error: string }` with status `401` when no session is present.
 * @returns `{ error: string }` with status `404` for anyone but a superadmin.
 * @returns `{ error: string }` with status `503` when Firestore could not be reached.
 */
export const GET = withSuperadmin(async (request, _context, session) => {
  const { afterCreatedAt, afterUid } = parseQuery(
    new URL(request.url).searchParams,
    querySchema,
  );

  return Response.json({
    page: await listAccountPage(
      session.idToken,
      afterCreatedAt && afterUid
        ? { createdAt: afterCreatedAt, uid: afterUid }
        : undefined,
    ),
  });
});
