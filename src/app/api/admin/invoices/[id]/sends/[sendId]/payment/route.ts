import { z } from "zod";

import { MAX_PAYMENT_NOTE_LENGTH } from "@/lib/admin/invoices/subscriber-billing";
import { ApiError } from "@/lib/api/errors";
import { parseBody } from "@/lib/api/validate";
import { withSuperadmin } from "@/lib/api/with-superadmin";
import { setInvoicePayment } from "@/lib/firebase/server-invoice-runs";

type Context = { params: Promise<{ id: string; sendId: string }> };

const RUN_ID = /^[A-Za-z0-9_-]{1,64}$/;

/** `<issueDay>_<uid>`, as `claimInvoiceSend` names a send record. */
const SEND_ID = /^\d{4}-\d{2}-\d{2}_[A-Za-z0-9_-]{1,128}$/;

/** The body of `PUT .../payment`: paid or not, and an optional note. */
const InvoicePaymentSchema = z.object({
  /** A bank or cash reference, for whoever checks it later. */
  note: z.string().trim().max(MAX_PAYMENT_NOTE_LENGTH).default(""),
  paid: z.boolean(),
});

/**
 * `PUT /api/admin/invoices/{id}/sends/{sendId}/payment`
 *
 * Marks one sent invoice paid (`{ paid: true, note? }`) or unpaid again
 * (`{ paid: false }`). There is no payment system yet: a superadmin checks the
 * payment by hand, marks it here, then changes the account's plan by hand.
 * Records who marked it (the caller) and when.
 *
 * @returns `{ invoice: InvoiceRecord }` with the payment fields updated.
 * @returns `{ error: string }` with status `400` for an invalid body.
 * @returns `{ error: string }` with status `401` when no session is present.
 * @returns `{ error: string }` with status `404` for anyone but a superadmin,
 *   for a malformed ID, or when there is no such invoice.
 * @returns `{ error: string }` with status `409` when the invoice never went out.
 * @returns `{ error: string }` with status `503` when Firestore could not be reached.
 */
export const PUT = withSuperadmin<Context>(
  async (request, context, session) => {
    const { id, sendId } = await context.params;

    if (!RUN_ID.test(id) || !SEND_ID.test(sendId)) {
      throw new ApiError(404, "Invoice not found.");
    }

    const body = await parseBody(request, InvoicePaymentSchema);
    const result = await setInvoicePayment(
      id,
      sendId,
      body.paid ? { note: body.note } : null,
      session.user.uid,
      session.idToken,
    );

    if (result.kind === "not-found") {
      throw new ApiError(404, "Invoice not found.");
    }
    if (result.kind === "not-sent") {
      throw new ApiError(
        409,
        "This invoice didn't go out, so it can't be marked paid.",
      );
    }

    return Response.json({ invoice: result.invoice });
  },
);
