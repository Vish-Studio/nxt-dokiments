import type { Metadata } from "next";

import { PageView } from "@/components/website/page-view/page-view";
import { pages } from "@/lib/cms/content";
import { pageMetadata } from "@/lib/seo/site";

export const metadata: Metadata = pageMetadata({
  description:
    "Every Dokiments feature in one place: marketplace templates, a client book, guided documents, PDF export, a CV builder and more.",
  path: "/features",
  title: "Features",
});

const Page = () => (
  <PageView
    className="features-page"
    content={pages.features}
  />
);

export default Page;
