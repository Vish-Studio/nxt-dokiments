import { toDayKey } from "@/lib/admin/schedule";
import { ApiError } from "@/lib/api/errors";
import { withSuperadmin } from "@/lib/api/with-superadmin";
import { listUserAccounts } from "@/lib/firebase/server-admin-portal";
import { getInvoiceRun } from "@/lib/firebase/server-invoice-runs";
import { sendInvoiceRun } from "@/lib/invoices/send-invoice-run";

type Context = { params: Promise<{ id: string }> };

/** A large audience takes a while at the provider's pace (`INVOICE_SEND_GAP_MS`). */
export const maxDuration = 300;

/**
 * `POST /api/admin/invoices/{id}/send`
 *
 * Sends a published send-now run today, as the signed-in superadmin. Scheduled
 * runs are refused: they go out with the daily scheduled send. Safe to retry:
 * subscribers already billed today are skipped (see `sendInvoiceRun`).
 *
 * @returns `{ summary: InvoiceSendSummary }`: how many were sent, skipped and failed.
 * @returns `{ error: string }` with status `401` when no session is present.
 * @returns `{ error: string }` with status `404` for anyone but a superadmin, or no such run.
 * @returns `{ error: string }` with status `409` when the run is a draft, scheduled, or already sent.
 * @returns `{ error: string }` with status `503` when Firestore could not be reached.
 */
export const POST = withSuperadmin<Context>(
  async (_request, context, session) => {
    const { id } = await context.params;
    const run = /^[A-Za-z0-9_-]{1,64}$/.test(id)
      ? await getInvoiceRun(id, session.idToken)
      : null;

    if (!run) throw new ApiError(404, "Invoice run not found.");
    if (run.state !== "published" || run.schedule !== "now") {
      throw new ApiError(
        409,
        "Only a published send-now run can be sent from here.",
      );
    }
    if (run.lastIssueDay) {
      throw new ApiError(409, "This run has already been sent.");
    }

    const summary = await sendInvoiceRun({
      accounts: await listUserAccounts(session.idToken),
      idToken: session.idToken,
      issueDay: toDayKey(),
      run,
    });

    return Response.json({ summary });
  },
);
