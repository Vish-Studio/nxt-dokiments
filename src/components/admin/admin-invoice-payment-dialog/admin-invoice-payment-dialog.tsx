"use client";

import {
  CheckCircleIcon,
  ArrowCounterClockwiseIcon,
} from "@phosphor-icons/react";
import { useState } from "react";

import { ConfirmDialog } from "@/components/commons/confirm-dialog/confirm-dialog";
import { Input } from "@/components/commons/input/input";
import { useSetInvoicePaymentMutation } from "@/hooks/queries/use-admin-invoices";
import {
  formatInvoicePeriod,
  type InvoiceRecord,
  MAX_PAYMENT_NOTE_LENGTH,
} from "@/lib/admin/invoices/subscriber-billing";
import { useToastStore } from "@/stores/toast-store";

export interface AdminInvoicePaymentDialogProps {
  /** The invoice to mark, or `null` while closed. */
  invoice: InvoiceRecord | null;
  /** Who it billed, for the question ("Maya Laurent"); optional. */
  subscriberName?: string;
  onClose: () => void;
}

/**
 * Confirms marking a sent invoice paid, with an optional payment reference,
 * or unpaid again when it already is.
 *
 * Payments are checked by hand, so the dialog reminds the superadmin to check
 * the plan after. Says what happened in a toast; a failure keeps the dialog
 * open with the reason.
 */
export const AdminInvoicePaymentDialog = ({
  invoice,
  onClose,
  subscriberName,
}: AdminInvoicePaymentDialogProps) => {
  const mutation = useSetInvoicePaymentMutation();
  const showToast = useToastStore((state) => state.showToast);
  const [note, setNote] = useState("");
  const markingPaid = invoice?.paidAt === null;

  const close = () => {
    setNote("");
    mutation.reset();
    onClose();
  };

  const confirm = () => {
    if (!invoice) return;

    mutation.mutate(
      { note: note.trim(), paid: markingPaid, record: invoice },
      {
        onSuccess: () => {
          showToast({
            message: markingPaid
              ? `${invoice.invoiceNumber} marked paid.`
              : `${invoice.invoiceNumber} marked unpaid.`,
            tone: "success",
          });
          close();
        },
      },
    );
  };

  const who = subscriberName ? ` from ${subscriberName}` : "";

  return (
    <ConfirmDialog
      cancelLabel="Cancel"
      confirmLabel={markingPaid ? "Mark paid" : "Mark unpaid"}
      confirmLoading={mutation.isPending}
      confirmVariant="primary"
      description={
        invoice
          ? markingPaid
            ? `Only mark it once the payment${who} for ${formatInvoicePeriod(invoice.issueDay)} has arrived. Then check the account's plan.`
            : `It will show as unpaid again. Check whether the account should stay on its plan.`
          : undefined
      }
      icon={markingPaid ? CheckCircleIcon : ArrowCounterClockwiseIcon}
      onClose={close}
      onConfirm={confirm}
      open={invoice !== null}
      title={
        invoice
          ? markingPaid
            ? `Mark ${invoice.invoiceNumber} paid?`
            : `Mark ${invoice.invoiceNumber} unpaid?`
          : ""
      }
      tone={markingPaid ? "success" : "warning"}
    >
      <div className="admin-invoice-payment-dialog grid gap-3">
        {markingPaid ? (
          <Input
            id="invoice-payment-note"
            label="Payment reference (optional)"
            maxLength={MAX_PAYMENT_NOTE_LENGTH}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Bank transfer ref, cash receipt…"
            value={note}
          />
        ) : null}
        {mutation.isError ? (
          <p
            className="text-sm text-error"
            role="alert"
          >
            {mutation.error.message}
          </p>
        ) : null}
      </div>
    </ConfirmDialog>
  );
};

export default AdminInvoicePaymentDialog;
