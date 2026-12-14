import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PagePreview } from "@/components/website/page-preview/page-preview";
import { cmsPreviewEnabled } from "@/lib/cms/preview";

import client from "../../../../tina/__generated__/client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { robots: { follow: false, index: false } };

interface PageProps {
  params: Promise<{ slug: string }>;
}

/** A page of the site in the TinaCMS visual editor (`/cms`). Not linked from anywhere. */
const Page = async ({ params }: PageProps) => {
  if (!cmsPreviewEnabled) {
    notFound();
  }

  const { slug } = await params;
  const [page, site] = await Promise.all([
    client.queries.page({ relativePath: `${slug}.json` }).catch(() => null),
    client.queries.site({ relativePath: "settings.json" }).catch(() => null),
  ]);

  if (!page || !site) {
    notFound();
  }

  return (
    <PagePreview
      page={page}
      site={site}
      slug={slug}
    />
  );
};

export default Page;
