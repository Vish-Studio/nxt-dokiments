"use client";

import { tinaField, useTina } from "tinacms/dist/react";

import { PageView } from "@/components/website/page-view/page-view";
import { pageClassNames } from "@/lib/cms/content";
import type { PageContent, SiteSettings } from "@/lib/cms/types";

/** What a Tina query hands the page: the data plus what `useTina` needs to keep it live. */
export interface TinaQueryResult {
  data: Record<string, unknown>;
  query: string;
  variables: object;
}

export interface PagePreviewProps {
  /** `content/pages/<slug>.json`'s file name without the extension. */
  page: TinaQueryResult;
  site: TinaQueryResult;
  slug: string;
}

/**
 * A page inside the visual editor: the same `PageView` as the live site, fed
 * by `useTina` so edits show as you type, with each section tagged so a click
 * on it opens its fields in the editor.
 */
export const PagePreview = ({ page, site, slug }: PagePreviewProps) => {
  const pageData = useTina(page).data;
  const siteData = useTina(site).data;

  return (
    <PageView
      className={pageClassNames[slug]}
      content={pageData.page as unknown as PageContent}
      editAttribute={(block) => tinaField(block)}
      site={siteData.site as unknown as SiteSettings}
    />
  );
};
