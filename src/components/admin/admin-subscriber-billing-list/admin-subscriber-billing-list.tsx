"use client";

import { UsersThreeIcon } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";

import { AdminStatusPill } from "@/components/admin/admin-status-pill/admin-status-pill";
import { roleBadgeVariants } from "@/components/admin/admin-users-view/admin-users-view";
import { Badge } from "@/components/commons/badge/badge";
import { EmptyState } from "@/components/commons/empty-state/empty-state";
import { DashboardList } from "@/components/dashboard/dashboard-list/dashboard-list";
import { DashboardListRow } from "@/components/dashboard/dashboard-list-row/dashboard-list-row";
import {
  formatPlanPrice,
  type InvoiceRecord,
  subscriberMonthLabels,
  subscriberMonthStatus,
  subscriberMonthTones,
} from "@/lib/admin/invoices/subscriber-billing";
import type { InvoiceRun } from "@/lib/admin/invoices/subscriber-invoice";
import { iconSize } from "@/lib/icons";
import { planNames } from "@/lib/subscription/plan-access";
import type { AdminUserAccount } from "@/types/admin";

const columns = [
  { className: "col-span-4", label: "Subscriber" },
  { className: "col-span-2", label: "Plan" },
  { className: "col-span-2", label: "Price" },
  { className: "col-span-4", label: "This month" },
];

export interface AdminSubscriberBillingListProps {
  /** Every monthly subscriber (Silver and Gold), in display order. */
  accounts: readonly AdminUserAccount[];
  /** Every invoice emailed, from `/api/admin/invoices/history`. */
  records: readonly InvoiceRecord[];
  runs: readonly InvoiceRun[];
  /** Today as `YYYY-MM-DD`; sets which month "This month" means. */
  today: string;
}

/**
 * Every monthly subscriber with their plan, its price and whether this
 * month's invoice has gone out, so a superadmin sees who still needs one.
 *
 * A row opens the account. Status comes from {@link subscriberMonthStatus}:
 * "Not invoiced" means no run will bill the account this month.
 */
export const AdminSubscriberBillingList = ({
  accounts,
  records,
  runs,
  today,
}: AdminSubscriberBillingListProps) => {
  const router = useRouter();

  if (accounts.length === 0) {
    return (
      <EmptyState
        description="Silver and Gold accounts show here with this month's invoice."
        icon={
          <UsersThreeIcon
            aria-hidden
            size={iconSize.feature}
            weight="bold"
          />
        }
        title="No monthly subscribers yet"
      />
    );
  }

  return (
    <div className="admin-subscriber-billing-list">
      <DashboardList columns={columns}>
        {accounts.map((account) => {
          const month = subscriberMonthStatus({
            account,
            records,
            runs,
            today,
          });

          return (
            <DashboardListRow
              key={account.uid}
              onSelect={() => router.push(`/admin/users/${account.uid}`)}
              selectLabel={`Open ${account.displayName}`}
            >
              <span className="pointer-events-none relative z-10 grid min-w-0 gap-0.5 sm:col-span-4">
                <b className="truncate font-title text-sm text-nox-noir">
                  {account.displayName}
                </b>
                <span className="truncate text-xs text-nox-noir/60">
                  {account.email}
                </span>
              </span>
              <span className="pointer-events-none relative z-10 flex items-center gap-2 sm:col-span-2">
                <Badge variant={roleBadgeVariants[account.role]}>
                  {planNames[account.role]}
                </Badge>
                <span className="text-sm text-nox-noir/70 sm:hidden">
                  {formatPlanPrice(account.role)}
                </span>
              </span>
              <span className="pointer-events-none relative z-10 hidden text-sm text-nox-noir sm:col-span-2 sm:block">
                {formatPlanPrice(account.role) ?? "—"}
              </span>
              {month ? (
                <span className="pointer-events-none relative z-10 grid min-w-0 justify-items-start gap-1 sm:col-span-4">
                  <AdminStatusPill
                    label={subscriberMonthLabels[month.state]}
                    tone={subscriberMonthTones[month.state]}
                  />
                  <span className="text-xs text-nox-noir/60">{month.note}</span>
                </span>
              ) : null}
            </DashboardListRow>
          );
        })}
      </DashboardList>
    </div>
  );
};

export default AdminSubscriberBillingList;
