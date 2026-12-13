import type { Metadata } from "next";

import { PageView } from "@/components/website/page-view/page-view";
import { pages } from "@/lib/cms/content";
import { pageMetadata } from "@/lib/seo/site";

export const metadata: Metadata = pageMetadata({
  description:
    "Build a CV that looks the part and send your first quotation or invoice. Dokiments is free to start for students.",
  path: "/for-students",
  title: "For students",
});

const Page = () => (
  <PageView
    className="students-page"
    content={pages["for-students"]}
  />
);

export default Page;
