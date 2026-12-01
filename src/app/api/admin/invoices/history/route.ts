import { ApiError } from "@/lib/api/errors";
import { withSuperadmin } from "@/lib/api/with-superadmin";
import {
  listInvoiceRecords,
  listInvoiceRuns,
} from "@/lib/firebase/server-invoice-runs";

/** Firebase UIDs are 1–128 URL-safe characters. */
const UID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

/**
 * `GET /api/admin/invoices/history`
 * `GET /api/admin/invoices/history?uid={uid}`
 *
 * Every invoice the runs have emailed or tried to, newest first: number, day,
 * plan, amount and status. With no payment system yet, this is what a
 * superadmin checks payments against before changing a plan by hand. With
 * `uid`, only that account's invoices (the account page).
 *
 * @returns `{ invoices: InvoiceRecord[] }`.
 * @returns `{ error: string }` with status `400` for a malformed `uid`.
 * @returns `{ error: string }` with status `401` when no session is present.
 * @returns `{ error: string }` with status `404` for anyone but a superadmin.
 * @returns `{ error: string }` with status `503` when Firestore could not be reached.
 */
export const GET = withSuperadmin(async (request, _context, session) => {
  const uid = new URL(request.url).searchParams.get("uid") ?? undefined;

  if (uid !== undefined && !UID_PATTERN.test(uid)) {
    throw new ApiError(400, "That account ID isn't valid.");
  }

  const runs = await listInvoiceRuns(session.idToken);
  const invoices = await listInvoiceRecords(
    runs.map((run) => run.id),
    session.idToken,
    uid,
  );

  return Response.json({ invoices });
});
