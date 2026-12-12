import type { Metadata } from "next";

import { FeaturesPage } from "@/components/website/features-page/features-page";
import { pageMetadata } from "@/lib/seo/site";

export const metadata: Metadata = pageMetadata({
  description:
    "Every Dokiments feature in one place: marketplace templates, a client book, guided documents, PDF export, a CV builder and more.",
  path: "/features",
  title: "Features",
});

const Page = () => <FeaturesPage />;

export default Page;
