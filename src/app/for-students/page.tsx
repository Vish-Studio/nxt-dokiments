import type { Metadata } from "next";

import { PageView } from "@/components/website/page-view/page-view";
import { pages } from "@/lib/cms/content";
import { pageMetadata } from "@/lib/seo/site";

export const metadata: Metadata = pageMetadata({
  description: pages["for-students"].description ?? "",
  path: "/for-students",
  title: pages["for-students"].title ?? "",
});

const Page = () => (
  <PageView
    className="students-page"
    content={pages["for-students"]}
  />
);

export default Page;
