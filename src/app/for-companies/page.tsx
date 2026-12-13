import type { Metadata } from "next";

import { PageView } from "@/components/website/page-view/page-view";
import { pages } from "@/lib/cms/content";
import { pageMetadata } from "@/lib/seo/site";

export const metadata: Metadata = pageMetadata({
  description:
    "Send consistent, professional quotations, contracts and invoices faster. Dokiments gives companies saved templates and a reusable client book.",
  path: "/for-companies",
  title: "For companies",
});

const Page = () => (
  <PageView
    className="companies-page"
    content={pages["for-companies"]}
  />
);

export default Page;
