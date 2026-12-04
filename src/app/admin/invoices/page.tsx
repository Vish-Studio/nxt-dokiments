import type { Metadata } from "next";

import { AdminInvoicesView } from "@/components/admin/admin-invoices-view/admin-invoices-view";
import { AppShell } from "@/components/dashboard/app-shell/app-shell";
import { requireSuperadmin } from "@/lib/admin/require-superadmin";
import { privatePageMetadata } from "@/lib/seo/site";

export const metadata: Metadata = privatePageMetadata("Admin invoices");

/** `/admin/invoices`: invoice runs that bill monthly subscribers. */
const AdminInvoicesPage = async () => {
  await requireSuperadmin();

  return (
    <AppShell
      activeItem="Invoices"
      area="admin"
      title="Invoices"
    >
      <AdminInvoicesView />
    </AppShell>
  );
};

export default AdminInvoicesPage;
