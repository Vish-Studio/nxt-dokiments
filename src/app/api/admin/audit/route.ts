import { z } from "zod";

import { parseQuery } from "@/lib/api/validate";
import { withSuperadmin } from "@/lib/api/with-superadmin";
import { listAuditEntries } from "@/lib/firebase/server-admin-audit";

const querySchema = z.object({
  before: z.coerce.number().int().positive().optional(),
});

/**
 * `GET /api/admin/audit`
 *
 * One page of the audit log, newest first. Reading it is not itself recorded,
 * so paging through the log does not fill it.
 *
 * @param before - Query parameter: epoch milliseconds, the `nextCursor` of the
 *   previous page. Omit for the newest page.
 * @returns `{ page: AdminAuditPage }`, that is `{ entries, nextCursor }`.
 * @returns `{ error: string }` with status `400` for a malformed `before`.
 * @returns `{ error: string }` with status `401` when no session is present.
 * @returns `{ error: string }` with status `404` for anyone but a superadmin.
 * @returns `{ error: string }` with status `503` when Firestore could not be reached.
 */
export const GET = withSuperadmin(async (request, _context, session) => {
  const { before } = parseQuery(new URL(request.url).searchParams, querySchema);

  return Response.json({
    page: await listAuditEntries(session.idToken, before),
  });
});
