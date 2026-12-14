import type { Metadata } from "next";

import { PageView } from "@/components/website/page-view/page-view";
import { pages } from "@/lib/cms/content";
import { pageMetadata } from "@/lib/seo/site";

export const metadata: Metadata = pageMetadata({
  description: pages["for-companies"].description ?? "",
  path: "/for-companies",
  title: pages["for-companies"].title ?? "",
});

const Page = () => (
  <PageView
    className="companies-page"
    content={pages["for-companies"]}
  />
);

export default Page;
