import { ApiError } from "@/lib/api/errors";
import { SaveInvoiceRunSchema } from "@/lib/api/invoice-run-schema";
import { parseBody } from "@/lib/api/validate";
import { withSuperadmin } from "@/lib/api/with-superadmin";
import {
  getInvoiceRun,
  updateInvoiceRunDocument,
} from "@/lib/firebase/server-invoice-runs";

type Context = { params: Promise<{ id: string }> };

const RUN_ID = /^[A-Za-z0-9_-]{1,64}$/;

const readRunId = async (context: Context) => {
  const { id } = await context.params;
  if (!RUN_ID.test(id)) throw new ApiError(404, "Invoice run not found.");
  return id;
};

/**
 * `GET /api/admin/invoices/{id}`
 *
 * One invoice run, for the run editor.
 *
 * @returns `{ run: InvoiceRun }`.
 * @returns `{ error: string }` with status `401` when no session is present.
 * @returns `{ error: string }` with status `404` for anyone but a superadmin, or no such run.
 * @returns `{ error: string }` with status `503` when Firestore could not be reached.
 */
export const GET = withSuperadmin<Context>(
  async (_request, context, session) => {
    const run = await getInvoiceRun(await readRunId(context), session.idToken);
    if (!run) throw new ApiError(404, "Invoice run not found.");

    return Response.json({ run });
  },
);

/**
 * `PUT /api/admin/invoices/{id}`
 *
 * Saves the editor's changes to a run. The send history (`lastIssueDay`,
 * `lastSentAt`, `sentCount`) is never written here, and `dueIssueDay` compares
 * months, so moving the day of the month cannot bill a month twice. Saving as
 * `draft` pauses a scheduled run.
 *
 * @returns `{ run: InvoiceRun }`.
 * @returns `{ error: string }` with status `400` for an invalid body.
 * @returns `{ error: string }` with status `401` when no session is present.
 * @returns `{ error: string }` with status `404` for anyone but a superadmin, or no such run.
 * @returns `{ error: string }` with status `409` when a run that has sent changes its kind of schedule.
 * @returns `{ error: string }` with status `503` when Firestore could not be reached.
 */
export const PUT = withSuperadmin<Context>(
  async (request, context, session) => {
    const runId = await readRunId(context);
    const input = await parseBody(request, SaveInvoiceRunSchema);

    const existing = await getInvoiceRun(runId, session.idToken);
    if (!existing) throw new ApiError(404, "Invoice run not found.");

    // Once a run has sent, its kind of schedule is fixed: turning a sent
    // one-off into a monthly run (or back) would reinterpret its history.
    if (existing.lastIssueDay && input.schedule !== existing.schedule) {
      throw new ApiError(
        409,
        "This run has already sent, so how often it sends can't change. Pause it and start a new run.",
      );
    }

    return Response.json({
      run: await updateInvoiceRunDocument(runId, input, session.idToken),
    });
  },
);
