import type { Metadata } from "next";

import { LegalPage } from "@/components/website/legal-page/legal-page";
import { legalPages } from "@/lib/cms/content";
import { pageMetadata } from "@/lib/seo/site";

export const metadata: Metadata = pageMetadata({
  description:
    "Terms governing access to and use of the Dokiments website and document workspace.",
  path: "/terms",
  title: "Terms of Use",
});

const TermsPage = () => {
  const content = legalPages.terms;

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

export default TermsPage;
