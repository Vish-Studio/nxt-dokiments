"use client";

import { useTina } from "tinacms/dist/react";

import { LegalPage } from "@/components/website/legal-page/legal-page";
import type { TinaQueryResult } from "@/components/website/page-preview/page-preview";
import type { LegalContent } from "@/lib/cms/types";

export interface LegalPreviewProps {
  legal: TinaQueryResult;
}

/** A legal page inside the visual editor, updating as the fields change. */
export const LegalPreview = ({ legal }: LegalPreviewProps) => {
  const content = useTina(legal).data.legal as unknown as LegalContent;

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
