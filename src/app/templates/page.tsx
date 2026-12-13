import type { Metadata } from "next";

import { PageView } from "@/components/website/page-view/page-view";
import { pages } from "@/lib/cms/content";
import { pageMetadata } from "@/lib/seo/site";

export const metadata: Metadata = pageMetadata({
  description: pages.templates.description ?? "",
  path: "/templates",
  title: pages.templates.title ?? "",
});

const Page = () => (
  <PageView
    className="templates-page"
    content={pages.templates}
  />
);

export default Page;
