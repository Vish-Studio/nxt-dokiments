import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { AdminSharingDetailView } from "@/components/admin/admin-sharing-detail-view/admin-sharing-detail-view";
import { AppShell } from "@/components/dashboard/app-shell/app-shell";
import { requireSuperadmin } from "@/lib/admin/require-superadmin";
import { getSampleShareLookup } from "@/lib/admin/sharing/dummy-data";
import { privatePageMetadata } from "@/lib/seo/site";
import { documentSharingEnabled } from "@/lib/sharing/feature-flag";

export const metadata: Metadata = privatePageMetadata("Admin share lookup");

type Props = { params: Promise<{ id: string }> };

const AdminSharingDetailPage = async ({ params }: Props) => {
  await requireSuperadmin();

  if (!documentSharingEnabled) notFound();

  const { id } = await params;
  // Sample data for now. When real, this is a server read of the share's
  // status fields only (never its title, contents or recipient emails).
  const lookup = getSampleShareLookup(id);

  if (!lookup) notFound();

  return (
    <AppShell
      activeItem="Sharing"
      area="admin"
      back={{ href: "/admin/sharing", label: "Sharing" }}
      title={`Share ${lookup.id}`}
    >
      <AdminSharingDetailView lookup={lookup} />
    </AppShell>
  );
};

export default AdminSharingDetailPage;
