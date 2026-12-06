"use client";

import { ReceiptIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { AdminInvoiceRunForm } from "@/components/admin/admin-invoice-run-form/admin-invoice-run-form";
import { AdminQueryState } from "@/components/admin/admin-query-state/admin-query-state";
import { EmptyState } from "@/components/commons/empty-state/empty-state";
import { LinkButton } from "@/components/commons/link-button/link-button";
import { useAdminInvoiceRunQuery } from "@/hooks/queries/use-admin-invoices";
import { useAdminBillingAccountsQuery } from "@/hooks/queries/use-admin-billing-accounts";
import { usePageHeader } from "@/hooks/use-page-header";
import { createInvoiceRun } from "@/lib/admin/invoices/subscriber-invoice";
import { iconSize } from "@/lib/icons";

export interface AdminInvoiceRunEditorProps {
  /** The run to edit, or `"new"` for a blank draft. */
  runId: string;
}

/**
 * The invoice run editor page, at `/admin/invoices/[id]` (`new` for a blank
 * draft): loads the run and the accounts, then hands both to
 * `AdminInvoiceRunForm`. A run that can't be loaded (including one that does
 * not exist) shows the error state with a retry.
 */
export const AdminInvoiceRunEditor = ({
  runId,
}: AdminInvoiceRunEditorProps) => {
  const isNew = runId === "new";
  const users = useAdminBillingAccountsQuery();
  const run = useAdminInvoiceRunQuery(runId);
  const [blank] = useState(() => createInvoiceRun());

  usePageHeader({
    back: { href: "/admin/invoices", label: "Invoices" },
    title: isNew ? "New invoice run" : "Edit invoice run",
  });

  const initial = isNew ? blank : run.data;

  return (
    <AdminQueryState
      errorTitle={
        users.isError
          ? "We couldn't load subscribers"
          : "We couldn't load this invoice run"
      }
      isError={users.isError || (!isNew && run.isError)}
      isPending={users.isPending || (!isNew && run.isPending)}
      loadingMessage="Loading invoice run"
      onRetry={() => {
        void users.refetch();
        if (!isNew) void run.refetch();
      }}
    >
      {initial ? (
        <AdminInvoiceRunForm
          accounts={users.data ?? []}
          initial={initial}
        />
      ) : (
        <EmptyState
          action={
            <LinkButton
              href="/admin/invoices"
              size="sm"
              variant="primary"
            >
              Back to invoices
            </LinkButton>
          }
          description="Check the link, or pick the run from the list."
          icon={
            <ReceiptIcon
              aria-hidden
              size={iconSize.feature}
              weight="bold"
            />
          }
          title="Invoice run not found"
        />
      )}
    </AdminQueryState>
  );
};

export default AdminInvoiceRunEditor;
