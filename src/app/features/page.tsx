import type { Metadata } from "next";

import { PageView } from "@/components/website/page-view/page-view";
import { pages } from "@/lib/cms/content";
import { pageMetadata } from "@/lib/seo/site";

export const metadata: Metadata = pageMetadata({
  description: pages.features.description ?? "",
  path: "/features",
  title: pages.features.title ?? "",
});

const Page = () => (
  <PageView
    className="features-page"
    content={pages.features}
  />
);

export default Page;
