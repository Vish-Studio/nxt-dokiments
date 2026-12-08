import type { DueRunResult } from "@/lib/invoices/run-due-invoices";

/** The fixed actor the daily invoice job is recorded as, in place of the billing account. */
export const SCHEDULER_ACTOR = {
  name: "Scheduled invoice send",
  /** Contains a colon, which no Firebase UID can, so it never collides with a person. */
  uid: "system:invoice-scheduler",
} as const;

/** The method recorded for work done by a schedule rather than an HTTP request. */
export const SCHEDULED_METHOD = "SCHEDULED";

/**
 * Words for what the daily job did with one run, for the audit log.
 *
 * Counts only, never a name, email or invoice number. Every action starts
 * "Scheduled invoice run", which is what `firestore.rules` accepts for the
 * scheduler actor, and stays under the rules' 120-character limit.
 *
 * @param result - What {@link runDueInvoiceRuns} reported for one run.
 * @returns The action sentence and the run ID as the target.
 *
 * @example
 * describeScheduledInvoiceRun({ runId: "r1", status: "sent", sent: 12, failed: 1, ... });
 * // { action: "Scheduled invoice run: 12 sent, 1 failed", target: "r1" }
 */
export const describeScheduledInvoiceRun = (
  result: DueRunResult,
): { action: string; target: string } => {
  if (result.status === "error") {
    return {
      action: "Scheduled invoice run: stopped with an error",
      target: result.runId,
    };
  }

  const parts = [`${result.sent} sent`];

  if (result.failed > 0) parts.push(`${result.failed} failed`);
  if (result.needsReview > 0) parts.push(`${result.needsReview} to review`);
  if (result.remaining > 0) parts.push(`${result.remaining} not reached`);

  return {
    action: `Scheduled invoice run: ${parts.join(", ")}`,
    target: result.runId,
  };
};
