import type { Metadata } from "next";

import { AdminInvoiceRunEditor } from "@/components/admin/admin-invoice-run-editor/admin-invoice-run-editor";
import { AppShell } from "@/components/dashboard/app-shell/app-shell";
import { requireSuperadmin } from "@/lib/admin/require-superadmin";
import { privatePageMetadata } from "@/lib/seo/site";

export const metadata: Metadata = privatePageMetadata("Admin invoice run");

type Props = { params: Promise<{ id: string }> };

/** `/admin/invoices/[id]`: create (`new`) or edit one invoice run. */
const AdminInvoiceRunPage = async ({ params }: Props) => {
  await requireSuperadmin();
  const { id } = await params;

  return (
    <AppShell
      activeItem="Invoices"
      area="admin"
      back={{ href: "/admin/invoices", label: "Invoices" }}
      title={id === "new" ? "New invoice run" : "Edit invoice run"}
    >
      {/* Keyed so opening another run starts from that run, not the last form. */}
      <AdminInvoiceRunEditor
        key={id}
        runId={id}
      />
    </AppShell>
  );
};

export default AdminInvoiceRunPage;
