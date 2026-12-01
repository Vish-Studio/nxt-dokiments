import { ReceiptIcon } from "@phosphor-icons/react";

import { AdminStatusPill } from "@/components/admin/admin-status-pill/admin-status-pill";
import { SettingsCard } from "@/components/dashboard/settings-card/settings-card";
import {
  formatInvoicePeriod,
  formatPlanPrice,
  type InvoiceRecord,
  subscriberMonthLabels,
  subscriberMonthStatus,
  subscriberMonthTones,
  sumInvoiceAmounts,
  unpaidInvoices,
} from "@/lib/admin/invoices/subscriber-billing";
import type { InvoiceRun } from "@/lib/admin/invoices/subscriber-invoice";
import { planNames } from "@/lib/subscription/plan-access";
import type { AdminUserAccount } from "@/types/admin";

export interface AdminUserBillingCardProps {
  account: AdminUserAccount;
  /** This account's invoices, newest first. */
  records: readonly InvoiceRecord[];
  runs: readonly InvoiceRun[];
  /** Today as `YYYY-MM-DD`; sets which month "This month" means. */
  today: string;
}

/**
 * One account's billing on its admin page: plan, price, this month's invoice
 * and the last one sent.
 *
 * Plans are changed by hand once a payment is checked, so the card puts the
 * plan beside the invoices it should match. Free and other unbilled plans say
 * they are not invoiced.
 */
export const AdminUserBillingCard = ({
  account,
  records,
  runs,
  today,
}: AdminUserBillingCardProps) => {
  const price = formatPlanPrice(account.role);
  const month = subscriberMonthStatus({ account, records, runs, today });
  const lastSent = records.find((record) => record.status === "sent");
  const unpaid = unpaidInvoices(records);
  const unpaidTotal = sumInvoiceAmounts(unpaid);

  return (
    <SettingsCard
      className="admin-user-billing-card"
      description={
        price
          ? "Check the payment against these invoices before changing the plan."
          : "This plan isn't billed monthly, so the account gets no new invoices."
      }
      icon={ReceiptIcon}
      title="Billing"
      tone="teal"
    >
      <dl className="grid gap-2 text-sm">
        <div className="flex justify-between gap-3 rounded-field bg-base-200 px-3 py-2.5">
          <dt className="text-nox-noir/70">Plan</dt>
          <dd className="text-right font-title font-bold text-nox-noir">
            {planNames[account.role]}
          </dd>
        </div>
        <div className="flex justify-between gap-3 rounded-field bg-base-200 px-3 py-2.5">
          <dt className="text-nox-noir/70">Price</dt>
          <dd className="text-right font-title font-bold text-nox-noir">
            {price ?? "Not billed"}
          </dd>
        </div>
        {month ? (
          <div className="flex justify-between gap-3 rounded-field bg-base-200 px-3 py-2.5">
            <dt className="shrink-0 whitespace-nowrap text-nox-noir/70">
              {formatInvoicePeriod(today)}
            </dt>
            <dd className="grid justify-items-end gap-1 text-right">
              <AdminStatusPill
                label={subscriberMonthLabels[month.state]}
                tone={subscriberMonthTones[month.state]}
              />
              <span className="text-xs text-nox-noir/60">{month.note}</span>
            </dd>
          </div>
        ) : null}
        <div className="flex justify-between gap-3 rounded-field bg-base-200 px-3 py-2.5">
          <dt className="text-nox-noir/70">Last invoice</dt>
          <dd className="text-right font-title font-bold text-nox-noir">
            {lastSent
              ? `${formatInvoicePeriod(lastSent.issueDay)}${lastSent.amount ? `, ${lastSent.amount}` : ""}`
              : "None yet"}
          </dd>
        </div>
        <div className="flex justify-between gap-3 rounded-field bg-base-200 px-3 py-2.5">
          <dt className="text-nox-noir/70">Awaiting payment</dt>
          <dd
            className={
              unpaid.length
                ? "text-right font-title font-bold text-error"
                : "text-right font-title font-bold text-nox-noir"
            }
          >
            {unpaid.length === 0
              ? "Nothing"
              : `${unpaid.length} ${unpaid.length === 1 ? "invoice" : "invoices"}${unpaidTotal ? `, ${unpaidTotal}` : ""}`}
          </dd>
        </div>
      </dl>
    </SettingsCard>
  );
};

export default AdminUserBillingCard;
