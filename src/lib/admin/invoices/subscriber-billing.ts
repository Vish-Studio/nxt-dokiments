import {
  type InvoiceRun,
  listInvoiceRecipients,
  monthlyPlanPrices,
} from "@/lib/admin/invoices/subscriber-invoice";
import { formatDate } from "@/lib/admin/format";
import { formatDayKey } from "@/lib/admin/schedule";
import type { AdminStatusTone } from "@/lib/admin/status-tone";
import { planNames } from "@/lib/subscription/plan-access";
import type { AdminUserAccount } from "@/types/admin";
import type { UserRole } from "@/types/auth";

/**
 * Where each monthly subscriber stands with their invoices, for the admin
 * Invoices page and the account page.
 *
 * Dokiments has no payment system yet: a superadmin invoices Silver and Gold
 * accounts every month, checks the payment by hand and changes the plan by
 * hand. So the portal shows every invoice ever sent to an account, whether
 * this month's invoice has gone out, and which sent invoices a superadmin has
 * marked paid. Client-safe; the server reads and writes the records.
 */

/**
 * Where one invoice stands.
 * - `pending`: being emailed now, or stuck mid-send (check it).
 * - `sent`: the email provider accepted it.
 * - `failed`: the provider could not take it; later sends retry it.
 * - `undeliverable`: the address is invalid or blocked; never retried.
 */
export type InvoiceSendStatus = "failed" | "pending" | "sent" | "undeliverable";

/** One invoice emailed to one subscriber, from `invoiceRuns/{runId}/sends`. */
export type InvoiceRecord = {
  /** The invoice total as emailed ("$12.00"); `""` on records from before it was stored. */
  amount: string;
  invoiceNumber: string;
  /** The day the invoice is dated, `YYYY-MM-DD`. */
  issueDay: string;
  /** When a superadmin marked it paid, epoch milliseconds; `null` while unpaid. */
  paidAt: number | null;
  /** UID of the superadmin who marked it paid; `""` while unpaid. */
  paidBy: string;
  /** What the superadmin noted about the payment (a bank reference); may be `""`. */
  paymentNote: string;
  /** The plan billed (`silver`, `gold`); `""` on records from before it was stored. */
  plan: string;
  runId: string;
  /** When the send finished, epoch milliseconds; `null` while pending. */
  settledAt: number | null;
  status: InvoiceSendStatus;
  uid: string;
};

/** Longest payment note a superadmin may store. */
export const MAX_PAYMENT_NOTE_LENGTH = 200;

/** A sent invoice nobody has marked paid yet. */
export const isAwaitingPayment = (record: InvoiceRecord): boolean =>
  record.status === "sent" && record.paidAt === null;

/**
 * The pill for one invoice: *Paid* or *Unpaid* once sent, otherwise its send
 * status (*Sending*, *Failed*, *Undeliverable*).
 */
export const invoiceRecordPill = (
  record: InvoiceRecord,
): { label: string; tone: AdminStatusTone } =>
  record.status !== "sent"
    ? {
        label: invoiceRecordStatusLabels[record.status],
        tone: invoiceRecordStatusTones[record.status],
      }
    : record.paidAt === null
      ? { label: "Unpaid", tone: "warning" }
      : { label: "Paid", tone: "success" };

/** Sent invoices still awaiting payment, newest first. */
export const unpaidInvoices = (
  records: readonly InvoiceRecord[],
): InvoiceRecord[] =>
  records
    .filter(isAwaitingPayment)
    .sort((a, b) => b.issueDay.localeCompare(a.issueDay));

/**
 * The sum of invoice amounts ("$19.55"), as "$39.10"; `null` when any amount
 * is missing (records from before amounts were stored), so a partial total is
 * never shown as the whole.
 */
export const sumInvoiceAmounts = (
  records: readonly InvoiceRecord[],
): string | null => {
  let cents = 0;

  for (const record of records) {
    const value = Number(record.amount.replace(/[^0-9.]/g, ""));
    if (!record.amount || !Number.isFinite(value)) return null;
    cents += Math.round(value * 100);
  }

  return `$${(cents / 100).toFixed(2)}`;
};

/** Words for an invoice's send status. */
export const invoiceRecordStatusLabels: Record<InvoiceSendStatus, string> = {
  failed: "Failed",
  pending: "Sending",
  sent: "Sent",
  undeliverable: "Undeliverable",
};

/** Pill tone per invoice status. */
export const invoiceRecordStatusTones: Record<
  InvoiceSendStatus,
  AdminStatusTone
> = {
  failed: "error",
  pending: "warning",
  sent: "success",
  undeliverable: "error",
};

/**
 * Where a subscriber's invoice for the current month stands.
 * - `paid`: emailed this month and marked paid.
 * - `sent`: emailed this month, awaiting payment.
 * - `scheduled`: a published run sends it later this month.
 * - `due`: its day has come; the next daily send (or Send now) emails it.
 * - `sending`: a send holds it right now, or is stuck and needs checking.
 * - `failed`: the email failed; the next send retries it.
 * - `undeliverable`: the address is invalid or blocked.
 * - `not-covered`: no run will invoice them this month. Needs a run.
 */
export type SubscriberMonthState =
  | "due"
  | "failed"
  | "not-covered"
  | "paid"
  | "scheduled"
  | "sending"
  | "sent"
  | "undeliverable";

/** Words for {@link SubscriberMonthState}, short enough for a pill. */
export const subscriberMonthLabels: Record<SubscriberMonthState, string> = {
  due: "To send",
  failed: "Failed",
  "not-covered": "Not invoiced",
  paid: "Paid",
  scheduled: "Scheduled",
  sending: "Sending",
  sent: "Unpaid",
  undeliverable: "Undeliverable",
};

/** Pill tone per {@link SubscriberMonthState}. */
export const subscriberMonthTones: Record<
  SubscriberMonthState,
  AdminStatusTone
> = {
  due: "warning",
  failed: "error",
  "not-covered": "error",
  paid: "success",
  scheduled: "info",
  sending: "warning",
  sent: "warning",
  undeliverable: "error",
};

/** A subscriber's invoice for the current month. */
export type SubscriberMonth = {
  /** The invoice number, once one exists for this month. */
  invoiceNumber: string | null;
  /** One line saying why, for under the pill. */
  note: string;
  /** The run that sends (or sent) it, to link to; `null` when none does. */
  runId: string | null;
  state: SubscriberMonthState;
};

/** Order in which a month's records win: a sent invoice settles the month. */
const recordPriority: InvoiceSendStatus[] = [
  "sent",
  "pending",
  "failed",
  "undeliverable",
];

const recordStates: Record<InvoiceSendStatus, SubscriberMonthState> = {
  failed: "failed",
  pending: "sending",
  sent: "sent",
  undeliverable: "undeliverable",
};

const recordNotes: Record<InvoiceSendStatus, string> = {
  failed: "The email failed. The next send retries it.",
  pending: "Being sent now. If it stays like this, check the email log.",
  sent: "",
  undeliverable: "The address is invalid or blocked.",
};

/** What a monthly plan costs, as "$12 a month"; `null` for plans not billed. */
export const formatPlanPrice = (role: UserRole): string | null => {
  const price = monthlyPlanPrices[role];
  return price === undefined ? null : `$${price} a month`;
};

/** Every invoice of one account, newest first. */
export const accountInvoices = (
  records: readonly InvoiceRecord[],
  uid: string,
): InvoiceRecord[] =>
  records
    .filter((record) => record.uid === uid)
    .sort((a, b) => b.issueDay.localeCompare(a.issueDay));

/** "December 2026" from a `YYYY-MM-DD` key. */
export const formatInvoicePeriod = (issueDay: string): string => {
  const [year, month] = issueDay.split("-").map(Number);

  return new Date(year, month - 1, 1).toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
  });
};

/**
 * Where an account's invoice for `today`'s month stands, or `null` when its
 * plan is not billed monthly (Free, Special, superadmin).
 *
 * A record for this month wins (a sent one first). Without one, the published
 * runs that cover the account's plan say when it will go out. A monthly run
 * that already sent this month without the account (it joined later) will not
 * send again until next month, so the account counts as not invoiced.
 *
 * @example
 * subscriberMonthStatus({ account, records, runs, today: "2026-12-05" });
 * // { state: "scheduled", note: "On 15/12/26 with Monthly billing", ... }
 */
export const subscriberMonthStatus = ({
  account,
  records,
  runs,
  today,
}: {
  account: AdminUserAccount;
  records: readonly InvoiceRecord[];
  runs: readonly InvoiceRun[];
  today: string;
}): SubscriberMonth | null => {
  if (monthlyPlanPrices[account.role] === undefined) return null;

  const month = today.slice(0, 7);
  const thisMonth = records.filter(
    (record) =>
      record.uid === account.uid && record.issueDay.slice(0, 7) === month,
  );
  const record = recordPriority
    .map((status) => thisMonth.find((item) => item.status === status))
    .find(Boolean);

  if (record) {
    const paid = record.status === "sent" && record.paidAt !== null;

    return {
      invoiceNumber: record.invoiceNumber,
      note: paid
        ? `${record.invoiceNumber}, paid ${formatDate(record.paidAt ?? 0)}.`
        : record.status === "sent"
          ? `${record.invoiceNumber}, dated ${formatDayKey(record.issueDay)}. Awaiting payment.`
          : recordNotes[record.status],
      runId: record.runId,
      state: paid ? "paid" : recordStates[record.status],
    };
  }

  let missedRun: InvoiceRun | null = null;
  const upcoming: { day: string; run: InvoiceRun }[] = [];

  for (const run of runs) {
    if (
      run.state !== "published" ||
      listInvoiceRecipients([account], run.audience).length === 0
    ) {
      continue;
    }

    if (run.schedule === "now") {
      if (run.lastSentAt === null) upcoming.push({ day: today, run });
      continue;
    }

    if (!run.startsOn) continue;

    if (run.schedule === "once") {
      if (run.startsOn.slice(0, 7) === month && !run.lastIssueDay) {
        upcoming.push({ day: run.startsOn, run });
      }
      continue;
    }

    const day = `${month}-${String(run.dayOfMonth).padStart(2, "0")}`;
    if (day < run.startsOn) continue;
    if (run.lastIssueDay.slice(0, 7) >= month) {
      missedRun = run;
      continue;
    }
    upcoming.push({ day, run });
  }

  const next = upcoming.sort((a, b) => a.day.localeCompare(b.day))[0];

  if (next) {
    const runName = next.run.name || "an untitled run";
    if (next.run.schedule === "now") {
      return {
        invoiceNumber: null,
        note: `Waiting for Send now on ${runName}.`,
        runId: next.run.id,
        state: "due",
      };
    }

    return next.day <= today
      ? {
          invoiceNumber: null,
          note: `Goes out with the next daily send (${runName}).`,
          runId: next.run.id,
          state: "due",
        }
      : {
          invoiceNumber: null,
          note: `On ${formatDayKey(next.day)} with ${runName}.`,
          runId: next.run.id,
          state: "scheduled",
        };
  }

  return {
    invoiceNumber: null,
    note: missedRun
      ? `${missedRun.name || "This month's run"} went out before this account joined. Send one by hand.`
      : `No published run invoices the ${planNames[account.role]} plan this month.`,
    runId: missedRun?.id ?? null,
    state: "not-covered",
  };
};
