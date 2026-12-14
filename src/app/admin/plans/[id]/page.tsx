import type { Metadata } from "next";

import { AdminPlanEditor } from "@/components/admin/admin-plan-editor/admin-plan-editor";
import { AppShell } from "@/components/dashboard/app-shell/app-shell";
import { requireSuperadmin } from "@/lib/admin/require-superadmin";
import { privatePageMetadata } from "@/lib/seo/site";

export const metadata: Metadata = privatePageMetadata("Admin plan");

type Props = { params: Promise<{ id: string }> };

/** `/admin/plans/[id]`: add (`new`) or edit one plan card. */
const AdminPlanPage = async ({ params }: Props) => {
  await requireSuperadmin();
  const { id } = await params;

  return (
    <AppShell
      activeItem="Plans"
      area="admin"
      back={{ href: "/admin/plans", label: "Plans" }}
      title={id === "new" ? "New plan" : "Edit plan"}
    >
      {/* Keyed so opening another plan starts from that plan, not the last form. */}
      <AdminPlanEditor
        key={id}
        planId={id}
      />
    </AppShell>
  );
};

export default AdminPlanPage;
