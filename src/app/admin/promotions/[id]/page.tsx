import type { Metadata } from "next";

import { AdminPromotionEditor } from "@/components/admin/admin-promotion-editor/admin-promotion-editor";
import { AppShell } from "@/components/dashboard/app-shell/app-shell";
import { requireSuperadmin } from "@/lib/admin/require-superadmin";
import { privatePageMetadata } from "@/lib/seo/site";

export const metadata: Metadata = privatePageMetadata("Admin promo campaign");

type Props = { params: Promise<{ id: string }> };

/** `/admin/promotions/[id]`: create (`new`) or edit one promo campaign. */
const AdminPromotionPage = async ({ params }: Props) => {
  await requireSuperadmin();
  const { id } = await params;

  return (
    <AppShell
      activeItem="Promotions"
      area="admin"
      back={{ href: "/admin/promotions", label: "Promotions" }}
      title={id === "new" ? "New campaign" : "Edit campaign"}
    >
      {/* Keyed so opening another campaign starts from that campaign, not the last form. */}
      <AdminPromotionEditor
        campaignId={id}
        key={id}
      />
    </AppShell>
  );
};

export default AdminPromotionPage;
