import type { Metadata } from "next";

import { LegalPage } from "@/components/website/legal-page/legal-page";
import { legalPages } from "@/lib/cms/content";
import { pageMetadata } from "@/lib/seo/site";

export const metadata: Metadata = pageMetadata({
  description:
    "How Dokiments uses cookies and browser storage, and how to manage your choices.",
  path: "/cookies",
  title: "Cookie Policy",
});

const CookiesPage = () => {
  const content = legalPages.cookies;

  return (
    <LegalPage
      description={content.description ?? ""}
      sections={(content.sections ?? []).map((section) => ({
        bullets: section?.bullets?.filter(Boolean) as string[] | undefined,
        paragraphs: (section?.paragraphs ?? []).filter(Boolean) as string[],
        title: section?.title ?? "",
      }))}
      title={content.title ?? ""}
      updatedAt={content.updatedAt ?? ""}
    />
  );
};

export default CookiesPage;
