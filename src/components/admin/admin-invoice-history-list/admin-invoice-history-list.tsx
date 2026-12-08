"use client";

import { ReceiptIcon } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { AdminInvoicePaymentDialog } from "@/components/admin/admin-invoice-payment-dialog/admin-invoice-payment-dialog";
import { AdminStatusPill } from "@/components/admin/admin-status-pill/admin-status-pill";
import { Button } from "@/components/commons/button/button";
import { EmptyState } from "@/components/commons/empty-state/empty-state";
import { DashboardList } from "@/components/dashboard/dashboard-list/dashboard-list";
import { DashboardListRow } from "@/components/dashboard/dashboard-list-row/dashboard-list-row";
import { formatDate } from "@/lib/admin/format";
import {
  formatInvoicePeriod,
  type InvoiceRecord,
  invoiceRecordPill,
} from "@/lib/admin/invoices/subscriber-billing";
import type { InvoiceRun } from "@/lib/admin/invoices/subscriber-invoice";
import { formatDayKey } from "@/lib/admin/schedule";
import { iconSize } from "@/lib/icons";
import { planNames } from "@/lib/subscription/plan-access";
import { cn } from "@/lib/utils";
import type { AdminUserAccount } from "@/types/admin";
import type { UserRole } from "@/types/auth";

export interface AdminInvoiceHistoryListProps {
  /**
   * Accounts by UID, to name each invoice's subscriber. Pass it on the
   * Invoices page; leave it out on an account's own page, where the column
   * would only repeat the account.
   */
  accounts?: ReadonlyMap<string, AdminUserAccount>;
  /** Invoices to list, newest first. */
  records: readonly InvoiceRecord[];
  /** Runs, to name the run each invoice came from. */
  runs: readonly InvoiceRun[];
  /** The account's name on its own page, for the Mark paid question. */
  subscriberName?: string;
}

const planName = (plan: string) =>
  plan in planNames ? planNames[plan as UserRole] : "—";

/**
 * Every invoice emailed, one row each: number and run, subscriber, the month
 * it bills, amount and plan, and whether it is paid.
 *
 * With no payment system, this is where a superadmin records payments checked
 * by hand: an *Unpaid* invoice has **Mark paid** (with an optional reference),
 * a *Paid* one shows when and the reference, with **Undo**. Both confirm in
 * {@link AdminInvoicePaymentDialog}. Rows open the account (with `accounts`)
 * or the run (without). Invoices from before the plan and amount were stored
 * show "—" for them.
 */
export const AdminInvoiceHistoryList = ({
  accounts,
  records,
  runs,
  subscriberName,
}: AdminInvoiceHistoryListProps) => {
  const router = useRouter();
  const [marking, setMarking] = useState<InvoiceRecord | null>(null);
  const runNames = new Map(runs.map((run) => [run.id, run.name]));
  const showSubscriber = accounts !== undefined;

  if (records.length === 0) {
    return (
      <EmptyState
        description="Invoices show here once a run sends them, with the month, plan and amount."
        icon={
          <ReceiptIcon
            aria-hidden
            size={iconSize.feature}
            weight="bold"
          />
        }
        title="No invoices sent yet"
      />
    );
  }

  const columns = showSubscriber
    ? [
        { className: "col-span-3", label: "Invoice" },
        { className: "col-span-2", label: "Subscriber" },
        { className: "col-span-2", label: "Period" },
        { className: "col-span-2", label: "Amount" },
        { className: "col-span-3 text-right", label: "Payment" },
      ]
    : [
        { className: "col-span-4", label: "Invoice" },
        { className: "col-span-2", label: "Period" },
        { className: "col-span-3", label: "Amount" },
        { className: "col-span-3 text-right", label: "Payment" },
      ];

  return (
    <div className="admin-invoice-history-list">
      <DashboardList columns={columns}>
        {records.map((record) => {
          const account = accounts?.get(record.uid);
          const runName = runNames.get(record.runId) || "Untitled run";
          const pill = invoiceRecordPill(record);
          const sent = record.status === "sent";
          const paid = sent && record.paidAt !== null;

          return (
            <DashboardListRow
              key={`${record.runId}/${record.issueDay}_${record.uid}`}
              onSelect={() =>
                router.push(
                  showSubscriber
                    ? `/admin/users/${record.uid}`
                    : `/admin/invoices/${record.runId}`,
                )
              }
              selectLabel={
                showSubscriber
                  ? `Open ${account?.displayName ?? "the account"} for invoice ${record.invoiceNumber}`
                  : `Open ${runName} for invoice ${record.invoiceNumber}`
              }
            >
              <span
                className={cn(
                  "pointer-events-none relative z-10 grid min-w-0 gap-0.5",
                  showSubscriber ? "sm:col-span-3" : "sm:col-span-4",
                )}
              >
                <b className="truncate font-mono text-sm text-nox-noir">
                  {record.invoiceNumber}
                </b>
                <span className="truncate text-xs text-nox-noir/60">
                  {runName} · dated {formatDayKey(record.issueDay)}
                </span>
              </span>
              {showSubscriber ? (
                <span className="pointer-events-none relative z-10 grid min-w-0 gap-0.5 sm:col-span-2">
                  <span className="truncate text-sm text-nox-noir">
                    {account?.displayName ?? "Deleted account"}
                  </span>
                  <span className="truncate text-xs text-nox-noir/60">
                    {account?.email ?? record.uid}
                  </span>
                </span>
              ) : null}
              <span
                className={cn(
                  "pointer-events-none relative z-10 text-sm text-nox-noir sm:col-span-2",
                )}
              >
                {formatInvoicePeriod(record.issueDay)}
              </span>
              <span
                className={cn(
                  "pointer-events-none relative z-10 grid gap-0.5",
                  showSubscriber ? "sm:col-span-2" : "sm:col-span-3",
                )}
              >
                <span className="text-sm font-semibold text-nox-noir">
                  {record.amount || "—"}
                </span>
                <span className="text-xs text-nox-noir/60">
                  {planName(record.plan)}
                </span>
              </span>
              <span className="relative z-20 grid justify-items-start gap-1 sm:col-span-3 sm:justify-items-end">
                <span className="flex items-center gap-2">
                  <AdminStatusPill
                    label={pill.label}
                    tone={pill.tone}
                  />
                  {sent ? (
                    <Button
                      aria-label={
                        paid
                          ? `Mark ${record.invoiceNumber} unpaid`
                          : `Mark ${record.invoiceNumber} paid`
                      }
                      className="h-8 min-h-8 px-3"
                      onClick={() => setMarking(record)}
                      size="sm"
                      variant={paid ? "ghost" : "outline"}
                    >
                      {paid ? "Undo" : "Mark paid"}
                    </Button>
                  ) : null}
                </span>
                {paid ? (
                  <span className="pointer-events-none max-w-full truncate text-xs text-nox-noir/60">
                    {formatDate(record.paidAt)}
                    {record.paymentNote ? ` · ${record.paymentNote}` : ""}
                  </span>
                ) : null}
              </span>
            </DashboardListRow>
          );
        })}
      </DashboardList>

      <AdminInvoicePaymentDialog
        invoice={marking}
        onClose={() => setMarking(null)}
        subscriberName={
          marking
            ? (accounts?.get(marking.uid)?.displayName ?? subscriberName)
            : undefined
        }
      />
    </div>
  );
};

export default AdminInvoiceHistoryList;
