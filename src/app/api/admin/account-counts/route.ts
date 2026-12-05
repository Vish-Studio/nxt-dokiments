import { withSuperadmin } from "@/lib/api/with-superadmin";
import { getAccountCounts } from "@/lib/firebase/server-admin-portal";

/**
 * `GET /api/admin/account-counts`
 *
 * Account totals for the admin Overview and Plans pages: accounts per plan,
 * paying accounts, and sign-ups per week. Counted by Firestore, so the reply
 * is numbers only, with no account and no email in it.
 *
 * @returns `{ counts: AdminAccountCounts }`.
 * @returns `{ error: string }` with status `401` when no session is present.
 * @returns `{ error: string }` with status `404` for anyone but a superadmin.
 * @returns `{ error: string }` with status `503` when Firestore could not be reached.
 */
export const GET = withSuperadmin(async (_request, _context, session) =>
  Response.json({ counts: await getAccountCounts(session.idToken) }),
);
