import "server-only";

import { createElement } from "react";

import {
  type InvoiceRun,
  invoiceTemplates,
  listInvoiceRecipients,
  subscriberInvoiceValues,
} from "@/lib/admin/invoices/subscriber-invoice";
import { hashedIdempotencyKey } from "@/lib/email/idempotency-key";
import { sendEmail } from "@/lib/email/send-email";
import {
  InvoiceEmail,
  invoiceEmailSubject,
} from "@/lib/email/templates/invoice-email";
import {
  claimInvoiceSend,
  markInvoiceRunSent,
  settleInvoiceSend,
} from "@/lib/firebase/server-invoice-runs";
import type { AdminUserAccount } from "@/types/admin";

/**
 * Gap between two emails, in milliseconds. Resend accepts about two requests a
 * second by default, so this keeps a run of any size under the limit.
 */
export const INVOICE_SEND_GAP_MS = 550;

/**
 * How long one call may spend sending, in milliseconds. Below the routes'
 * `maxDuration` (300 s), so a call stops between two emails instead of being
 * killed in the middle of one; the rest go out on the next call.
 */
export const INVOICE_SEND_BUDGET_MS = 240_000;

/** What one call of {@link sendInvoiceRun} did. */
export type InvoiceSendSummary = {
  /** Could not be taken by the provider; retried by a later send. */
  failed: number;
  issueDay: string;
  /** Left for a person to check: stuck mid-send, or out of attempts. */
  needsReview: number;
  /** Not reached before the time budget ran out; the next call sends them. */
  remaining: number;
  /** Invoices emailed in this call. */
  sent: number;
  /** Already sent, or being sent by another call right now. */
  skipped: number;
  /** Everyone the run's audience covered. */
  total: number;
  /** Invalid or blocked addresses; final, never retried. */
  undeliverable: number;
};

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Emails every subscriber in a run's audience their invoice for one issue day.
 *
 * Safe to call again, and safe if two calls overlap: each invoice is claimed
 * first (`claimInvoiceSend`), so it is emailed at most once, and the email
 * carries an idempotency key built from the run, day and account. An invoice
 * whose send may have been cut off is never resent automatically; it is
 * counted in `needsReview`.
 *
 * The run's `lastIssueDay` only moves to `issueDay` once nothing is left to
 * retry (no `failed`, nothing `remaining`), so the next send picks those up.
 * Never throws for a single email; it does throw when Firestore cannot be read
 * or written, which the caller reports.
 *
 * @param input.idToken - A superadmin's ID token (the caller's, or the billing
 *   account's in the cron route).
 * @param input.gapMs - Pause between emails; tests pass `0`.
 * @param input.budgetMs - Time allowed for this call.
 * @param input.clock - Epoch milliseconds now; tests pass a fake.
 */
export const sendInvoiceRun = async ({
  accounts,
  budgetMs = INVOICE_SEND_BUDGET_MS,
  clock = Date.now,
  gapMs = INVOICE_SEND_GAP_MS,
  idToken,
  issueDay,
  run,
}: {
  accounts: readonly AdminUserAccount[];
  budgetMs?: number;
  clock?: () => number;
  gapMs?: number;
  idToken: string;
  issueDay: string;
  run: InvoiceRun;
}): Promise<InvoiceSendSummary> => {
  const template = invoiceTemplates.find((item) => item.id === run.templateId);
  if (!template) {
    throw new Error(`Invoice run ${run.id} has no valid template.`);
  }

  const deadline = clock() + budgetMs;
  const recipients = listInvoiceRecipients(accounts, run.audience);
  const summary: InvoiceSendSummary = {
    failed: 0,
    issueDay,
    needsReview: 0,
    remaining: 0,
    sent: 0,
    skipped: 0,
    total: recipients.length,
    undeliverable: 0,
  };
  let emailed = 0;

  for (const [index, account] of recipients.entries()) {
    if (clock() >= deadline) {
      summary.remaining = recipients.length - index;
      break;
    }

    const values = subscriberInvoiceValues({
      account,
      issueDay,
      run,
      template,
    });
    const claim = await claimInvoiceSend(
      run.id,
      issueDay,
      account.uid,
      {
        amount: values.total,
        number: values.invoiceNumber,
        plan: account.role,
      },
      idToken,
      clock(),
    );

    if (claim.kind === "skip") {
      if (claim.reason === "needs-review") summary.needsReview += 1;
      else if (claim.reason === "undeliverable") summary.undeliverable += 1;
      else summary.skipped += 1;
      continue;
    }

    if (emailed > 0 && gapMs > 0) await wait(gapMs);
    emailed += 1;

    const invoiceValues = { ...values, invoiceNumber: claim.invoiceNumber };
    const result = await sendEmail({
      idempotencyKey: hashedIdempotencyKey(
        "invoice",
        run.id,
        issueDay,
        account.uid,
      ),
      react: createElement(InvoiceEmail, { values: invoiceValues }),
      subject: invoiceEmailSubject(invoiceValues),
      to: account.email,
    });

    const outcome = result.ok
      ? "sent"
      : result.reason === "blocked" || result.reason === "invalid-recipient"
        ? "undeliverable"
        : "failed";

    await settleInvoiceSend(run.id, issueDay, account.uid, outcome, idToken);
    summary[outcome === "sent" ? "sent" : outcome] += 1;

    if (!result.ok) {
      console.warn(
        `[invoices] run ${run.id}: email not sent (${result.reason})`,
      );
    }
  }

  await markInvoiceRunSent(
    run.id,
    summary.failed === 0 && summary.remaining === 0 ? issueDay : null,
    summary.sent,
    idToken,
  );

  return summary;
};
