import "server-only";

import { dueIssueDay } from "@/lib/admin/invoices/subscriber-invoice";
import { listUserAccounts } from "@/lib/firebase/server-admin-portal";
import { listInvoiceRuns } from "@/lib/firebase/server-invoice-runs";
import {
  type InvoiceSendSummary,
  sendInvoiceRun,
} from "@/lib/invoices/send-invoice-run";

/** One run the scheduled send handled, for the cron response and logs. */
export type DueRunResult =
  | ({ runId: string; status: "sent" } & InvoiceSendSummary)
  | { runId: string; status: "error" };

/**
 * Sends every published run that owes an issue day today (see `dueIssueDay`).
 *
 * Runs go one after another so the email pace holds across runs. One run that
 * fails (Firestore unreachable mid-way) is reported and the others still go;
 * its sends that did go out are recorded, so the next day picks up the rest.
 *
 * @param input.idToken - A superadmin ID token (the billing account's).
 * @param input.today - `YYYY-MM-DD` in the server's time zone (UTC on Vercel).
 * @returns One entry per due run; empty when nothing is due.
 */
export const runDueInvoiceRuns = async ({
  gapMs,
  idToken,
  today,
}: {
  gapMs?: number;
  idToken: string;
  today: string;
}): Promise<DueRunResult[]> => {
  const due = (await listInvoiceRuns(idToken)).flatMap((run) => {
    const issueDay = dueIssueDay(run, today);
    return issueDay ? [{ issueDay, run }] : [];
  });

  if (due.length === 0) return [];

  const accounts = await listUserAccounts(idToken);
  const results: DueRunResult[] = [];

  for (const { issueDay, run } of due) {
    try {
      const summary = await sendInvoiceRun({
        accounts,
        gapMs,
        idToken,
        issueDay,
        run,
      });
      results.push({ runId: run.id, status: "sent", ...summary });
    } catch (error) {
      console.error(`[invoices] run ${run.id} failed`, error);
      results.push({ runId: run.id, status: "error" });
    }
  }

  return results;
};
