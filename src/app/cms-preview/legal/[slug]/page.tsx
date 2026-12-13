import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { LegalPreview } from "@/components/website/legal-preview/legal-preview";
import { cmsPreviewEnabled } from "@/lib/cms/preview";

import client from "../../../../../tina/__generated__/client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { robots: { follow: false, index: false } };

interface PageProps {
  params: Promise<{ slug: string }>;
}

/** A legal page in the TinaCMS visual editor (`/cms`). Not linked from anywhere. */
const Page = async ({ params }: PageProps) => {
  if (!cmsPreviewEnabled) {
    notFound();
  }

  const { slug } = await params;
  const legal = await client.queries
    .legal({ relativePath: `${slug}.json` })
    .catch(() => null);

  if (!legal) {
    notFound();
  }

  return <LegalPreview legal={legal} />;
};

export default Page;
