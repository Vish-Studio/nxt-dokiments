import { BlockView } from "@/components/website/block-view/block-view";
import { WebsitePage } from "@/components/website/website-page/website-page";
import { normalizeBlock } from "@/lib/cms/blocks";
import type { PageContent, SiteSettings } from "@/lib/cms/types";

export interface PageViewProps {
  className?: string;
  content: PageContent;
  /**
   * The visual editor's hook: returns the `data-tina-field` value for a block
   * so clicking a section opens its fields. Left out on the live site.
   */
  editAttribute?: (block: Record<string, unknown>) => string | undefined;
  site?: SiteSettings;
}

/** A page of the website, built from the ordered sections in its content file. */
export const PageView = ({
  className,
  content,
  editAttribute,
  site,
}: PageViewProps) => (
  <WebsitePage
    className={className}
    site={site}
  >
    {(content.blocks ?? []).map((raw, index) => {
      const block = normalizeBlock(raw);

      if (!block) {
        return null;
      }

      const field = editAttribute?.(raw as Record<string, unknown>);

      return field ? (
        <div
          data-tina-field={field}
          key={`${block._template}-${index}`}
        >
          <BlockView block={block} />
        </div>
      ) : (
        <BlockView
          block={block}
          key={`${block._template}-${index}`}
        />
      );
    })}
  </WebsitePage>
);
