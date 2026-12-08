"use client";

import { PlusIcon, ReceiptIcon } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { AdminInvoiceHistoryList } from "@/components/admin/admin-invoice-history-list/admin-invoice-history-list";
import { AdminQueryState } from "@/components/admin/admin-query-state/admin-query-state";
import { AdminStatTile } from "@/components/admin/admin-stat-tile/admin-stat-tile";
import { AdminStatusPill } from "@/components/admin/admin-status-pill/admin-status-pill";
import { AdminSubscriberBillingList } from "@/components/admin/admin-subscriber-billing-list/admin-subscriber-billing-list";
import { EmptyState } from "@/components/commons/empty-state/empty-state";
import { LinkButton } from "@/components/commons/link-button/link-button";
import { DashboardList } from "@/components/dashboard/dashboard-list/dashboard-list";
import { DashboardListRow } from "@/components/dashboard/dashboard-list-row/dashboard-list-row";
import {
  useAdminInvoiceHistoryQuery,
  useAdminInvoiceRunsQuery,
} from "@/hooks/queries/use-admin-invoices";
import { useAdminBillingAccountsQuery } from "@/hooks/queries/use-admin-billing-accounts";
import { formatCount } from "@/lib/admin/format";
import {
  formatInvoicePeriod,
  subscriberMonthStatus,
  sumInvoiceAmounts,
  unpaidInvoices,
} from "@/lib/admin/invoices/subscriber-billing";
import {
  describeInvoiceSchedule,
  getInvoiceRunStatus,
  invoiceAudienceLabels,
  invoiceRunStatusLabels,
  invoiceTemplateLabel,
  invoiceTemplates,
  listInvoiceRecipients,
  monthlyPlanPrices,
  nextSendDays,
} from "@/lib/admin/invoices/subscriber-invoice";
import {
  formatDayKey,
  scheduleStatusTones,
  toDayKey,
} from "@/lib/admin/schedule";
import { iconSize } from "@/lib/icons";

const columns = [
  { className: "col-span-5", label: "Run" },
  { className: "col-span-4", label: "When" },
  { className: "col-span-3 text-right", label: "Status" },
];

const sectionTitle = "font-title text-xl font-bold text-nox-noir";

/**
 * The admin Invoices page: who pays what, whether this month's invoice has
 * gone out, the runs that send them, and every invoice ever sent.
 *
 * There is no payment system yet, so a superadmin invoices monthly
 * subscribers, checks payments by hand against **All invoices** and changes
 * plans by hand. Subscribers come from `/api/admin/billing-accounts` (Silver and Gold,
 * priced by `monthlyPlanPrices`), runs from `/api/admin/invoices`, invoices
 * from `/api/admin/invoices/history`.
 */
export const AdminInvoicesView = () => {
  const router = useRouter();
  const users = useAdminBillingAccountsQuery({ invoiced: true });
  const invoiceRuns = useAdminInvoiceRunsQuery();
  const history = useAdminInvoiceHistoryQuery();
  const runs = invoiceRuns.data ?? [];
  const records = history.data ?? [];
  const [today] = useState(toDayKey);

  const subscribers = listInvoiceRecipients(users.data ?? [], "all");
  const billedMonthly = subscribers.reduce(
    (sum, account) => sum + (monthlyPlanPrices[account.role] ?? 0),
    0,
  );
  const upcoming = runs
    .filter((run) => run.state === "published")
    .flatMap((run) => nextSendDays(run, today, 1))
    .sort();
  const unpaid = unpaidInvoices(records);
  const unpaidTotal = sumInvoiceAmounts(unpaid);
  const toInvoice = subscribers.filter((account) => {
    const state = subscriberMonthStatus({
      account,
      records,
      runs,
      today,
    })?.state;
    return state !== "paid" && state !== "sent" && state !== "scheduled";
  }).length;
  const accountsById = new Map(
    (users.data ?? []).map((account) => [account.uid, account]),
  );

  return (
    <AdminQueryState
      errorTitle="We couldn't load invoices"
      isError={users.isError || invoiceRuns.isError || history.isError}
      isPending={users.isPending || invoiceRuns.isPending || history.isPending}
      loadingMessage="Loading invoices"
      onRetry={() => {
        void users.refetch();
        void invoiceRuns.refetch();
        void history.refetch();
      }}
    >
      <div className="admin-invoices-view grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <AdminStatTile
            href="/admin/plans"
            label="Monthly subscribers"
            note="Silver and Gold"
            toneClassName="bg-play-purple"
            value={formatCount(subscribers.length)}
          />
          <AdminStatTile
            label="Billed each month"
            note="Before tax"
            toneClassName="bg-success/40"
            value={`$${formatCount(billedMonthly)}`}
          />
          <AdminStatTile
            label="Next send"
            note={
              upcoming.length ? "Earliest scheduled run" : "Nothing scheduled"
            }
            toneClassName="bg-golden-harvest"
            value={upcoming[0] ? formatDayKey(upcoming[0]) : "—"}
          />
          <AdminStatTile
            label="Awaiting payment"
            note={
              unpaidTotal
                ? `${formatCount(unpaid.length)} unpaid ${unpaid.length === 1 ? "invoice" : "invoices"}`
                : "Unpaid invoices; older ones have no stored amount"
            }
            toneClassName="bg-play-blue"
            value={unpaidTotal ?? formatCount(unpaid.length)}
          />
        </div>

        <section
          aria-labelledby="invoices-subscribers"
          className="grid gap-3"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2
              className={sectionTitle}
              id="invoices-subscribers"
            >
              Subscribers in {formatInvoicePeriod(today)}
            </h2>
            <p className="text-sm text-nox-noir/70">
              {toInvoice === 0
                ? "Everyone is invoiced or scheduled"
                : `${formatCount(toInvoice)} still to invoice`}
            </p>
          </div>
          <AdminSubscriberBillingList
            accounts={subscribers}
            records={records}
            runs={runs}
            today={today}
          />
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className={sectionTitle}>
            Invoice runs{" "}
            <span className="text-sm font-normal text-nox-noir/60">
              {formatCount(runs.length)}
            </span>
          </h2>
          <LinkButton
            href="/admin/invoices/new"
            icon={
              <PlusIcon
                aria-hidden
                size={iconSize.control}
                weight="bold"
              />
            }
            iconPosition="left"
            size="sm"
            variant="primary"
          >
            New invoice run
          </LinkButton>
        </div>

        {runs.length === 0 ? (
          <EmptyState
            description="Create a run to bill your Silver and Gold subscribers, once or every month."
            icon={
              <ReceiptIcon
                aria-hidden
                size={iconSize.feature}
                weight="bold"
              />
            }
            title="No invoice runs yet"
          />
        ) : (
          <DashboardList columns={columns}>
            {runs.map((run) => {
              const status = getInvoiceRunStatus(run, today);
              const template = invoiceTemplates.find(
                (item) => item.id === run.templateId,
              );
              const next = nextSendDays(run, today, 1)[0];

              return (
                <DashboardListRow
                  key={run.id}
                  onSelect={() => router.push(`/admin/invoices/${run.id}`)}
                  selectLabel={`Open ${run.name || "untitled run"}`}
                >
                  <span className="pointer-events-none relative z-10 grid min-w-0 gap-0.5 sm:col-span-5">
                    <b className="truncate font-title text-sm text-nox-noir">
                      {run.name || "Untitled run"}
                    </b>
                    <span className="truncate text-xs text-nox-noir/60">
                      {invoiceAudienceLabels[run.audience]} ·{" "}
                      {template
                        ? invoiceTemplateLabel(template)
                        : "No template"}
                    </span>
                  </span>
                  <span className="pointer-events-none relative z-10 grid min-w-0 gap-0.5 sm:col-span-4">
                    <span className="truncate text-sm">
                      {describeInvoiceSchedule(run)}
                    </span>
                    <span className="truncate text-xs text-nox-noir/60">
                      {run.sentCount > 0
                        ? `${formatCount(run.sentCount)} sent`
                        : "Not sent yet"}
                      {next && run.state === "published"
                        ? ` · next ${formatDayKey(next)}`
                        : ""}
                    </span>
                  </span>
                  <span className="pointer-events-none relative z-10 sm:col-span-3 sm:text-right">
                    <AdminStatusPill
                      label={invoiceRunStatusLabels[status]}
                      tone={scheduleStatusTones[status]}
                    />
                  </span>
                </DashboardListRow>
              );
            })}
          </DashboardList>
        )}

        <section
          aria-labelledby="invoices-history"
          className="grid gap-3"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2
              className={sectionTitle}
              id="invoices-history"
            >
              All invoices
            </h2>
            <p className="text-sm text-nox-noir/70">
              Mark an invoice paid once its payment arrives.
            </p>
          </div>
          <AdminInvoiceHistoryList
            accounts={accountsById}
            records={records}
            runs={runs}
          />
        </section>
      </div>
    </AdminQueryState>
  );
};

export default AdminInvoicesView;
