import type { Metadata } from "next";

import { TemplatesPage } from "@/components/website/templates-page/templates-page";
import { pageMetadata } from "@/lib/seo/site";

export const metadata: Metadata = pageMetadata({
  description:
    "Preview Dokiments' business document templates: invoices, quotations, contracts, proposals and more, in a range of styles.",
  path: "/templates",
  title: "Business Document Templates",
});

const Page = () => <TemplatesPage />;

export default Page;
