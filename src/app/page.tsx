import type { Metadata } from "next";

import { PageView } from "@/components/website/page-view/page-view";
import { pages } from "@/lib/cms/content";
import { getPublishedPlans } from "@/lib/firebase/server-plans";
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

/** The homepage. Its pricing section shows the plans saved in the admin portal. */
const Page = async () => {
  const plans = await getPublishedPlans();

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: toJsonLd(homeStructuredData) }}
      />
      <PageView
        className="landing"
        content={pages.home}
        plans={plans}
      />
    </>
  );
};

export default Page;
