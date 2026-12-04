import { SaveInvoiceRunSchema } from "@/lib/api/invoice-run-schema";
import { parseBody } from "@/lib/api/validate";
import { withSuperadmin } from "@/lib/api/with-superadmin";
import {
  createInvoiceRunDocument,
  listInvoiceRuns,
} from "@/lib/firebase/server-invoice-runs";

/**
 * `GET /api/admin/invoices`
 *
 * Every invoice run, most recently saved first, for the admin Invoices page.
 *
 * @returns `{ runs: InvoiceRun[] }`.
 * @returns `{ error: string }` with status `401` when no session is present.
 * @returns `{ error: string }` with status `404` for anyone but a superadmin.
 * @returns `{ error: string }` with status `503` when Firestore could not be reached.
 */
export const GET = withSuperadmin(async (_request, _context, session) =>
  Response.json({ runs: await listInvoiceRuns(session.idToken) }),
);

/**
 * `POST /api/admin/invoices`
 *
 * Creates an invoice run from the editor (`SaveInvoiceRunSchema`). Creating a
 * run sends nothing: a scheduled run waits for the daily send, and a send-now
 * run waits for `POST /api/admin/invoices/{id}/send`.
 *
 * @returns `{ run: InvoiceRun }` with status `201`.
 * @returns `{ error: string }` with status `400` for an invalid body.
 * @returns `{ error: string }` with status `401` when no session is present.
 * @returns `{ error: string }` with status `404` for anyone but a superadmin.
 * @returns `{ error: string }` with status `503` when Firestore could not be reached.
 */
export const POST = withSuperadmin(async (request, _context, session) => {
  const input = await parseBody(request, SaveInvoiceRunSchema);
  const run = await createInvoiceRunDocument(input, session.idToken);

  return Response.json({ run }, { status: 201 });
});
