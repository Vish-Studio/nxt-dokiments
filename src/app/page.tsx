import type { Metadata } from "next";

import { PageView } from "@/components/website/page-view/page-view";
import { pages } from "@/lib/cms/content";
import { homeStructuredData } from "@/lib/seo/home-structured-data";
import {
  defaultDescription,
  homeTitle,
  pageMetadata,
  toJsonLd,
} from "@/lib/seo/site";

export const metadata: Metadata = pageMetadata({
  absoluteTitle: true,
  description: pages.home.description || defaultDescription,
  path: "/",
  title: pages.home.title || homeTitle,
});

const Page = () => {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: toJsonLd(homeStructuredData) }}
      />
      <PageView
        className="landing"
        content={pages.home}
      />
    </>
  );
};

export default Page;
