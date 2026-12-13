import type { Metadata } from "next";

import { PageView } from "@/components/website/page-view/page-view";
import { pages } from "@/lib/cms/content";
import { pageMetadata } from "@/lib/seo/site";

export const metadata: Metadata = pageMetadata({
  description:
    "Preview Dokiments' business document templates: invoices, quotations, contracts, proposals and more, in a range of styles.",
  path: "/templates",
  title: "Business Document Templates",
});

const Page = () => (
  <PageView
    className="templates-page"
    content={pages.templates}
  />
);

export default Page;
