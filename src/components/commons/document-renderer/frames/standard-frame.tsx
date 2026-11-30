import { Fragment } from "react";

import { DocumentLogo } from "@/components/commons/document-logo/document-logo";
import type { ResolvedBlock, ResolvedDocument } from "@/lib/template-engine";
import { cn } from "@/lib/utils";

import { themeBaseClasses } from "../bases/theme-base-classes";
import { ColumnsBlock } from "../blocks/columns-block";
import { DividerBlock } from "../blocks/divider-block";
import { FieldBlock } from "../blocks/field-block";
import { FieldGridBlock } from "../blocks/field-grid-block";
import { LineItemsBlock } from "../blocks/line-items-block";
import { PartiesBlock } from "../blocks/parties-block";
import { SpacerBlock } from "../blocks/spacer-block";
import { TextBlock } from "../blocks/text-block";
import { TotalsBlock } from "../blocks/totals-block";
import type { DocumentSlots, StandardRenderContext } from "../render-context";

export interface StandardFrameProps {
  className?: string;
  resolved: Extract<ResolvedDocument, { frame: "standard" }>;
  slots?: DocumentSlots;
}

/** The business-document page: a header band, then the body's blocks. */
export const StandardFrame = ({
  className,
  resolved,
  slots,
}: StandardFrameProps) => {
  const classes = themeBaseClasses[resolved.base].standard;
  const context: StandardRenderContext = {
    classes,
    options: resolved.options,
    slots,
  };
  const isCompact = resolved.options.density === "compact";
  const isPrint = resolved.options.layout === "print";
  const { logo } = resolved.header;
  // Without a logo the header is exactly what it was before logos existed.
  const logoElement = logo ? (
    <DocumentLogo
      alt={logo.alt}
      density={resolved.options.density}
      layout={resolved.options.layout}
      logo={{ height: logo.height, url: logo.src, width: logo.width }}
      variant="standard"
    />
  ) : null;

  // The eyebrow and title, the same with or without a logo beside them.
  const heading = (
    <>
      <p className={cn(classes.eyebrow, isCompact && "text-[11px]!")}>
        {resolved.header.eyebrow}
      </p>
      <h2 className={cn(classes.title, isCompact && "text-xl!")}>
        {resolved.header.title}
      </h2>
    </>
  );

  const renderBlock = (block: ResolvedBlock) => {
    switch (block.kind) {
      case "parties":
        return (
          <PartiesBlock
            block={block}
            context={context}
            key={block.id}
          />
        );
      case "fieldGrid":
        return (
          <FieldGridBlock
            block={block}
            context={context}
            key={block.id}
          />
        );
      case "field":
        return (
          <FieldBlock
            block={block}
            context={context}
            key={block.id}
          />
        );
      case "text":
        return (
          <TextBlock
            block={block}
            context={context}
            key={block.id}
          />
        );
      case "lineItems":
        return (
          <LineItemsBlock
            block={block}
            key={block.id}
          />
        );
      case "totals":
        return (
          <Fragment key={block.id}>
            <TotalsBlock
              block={block}
              context={context}
            />
          </Fragment>
        );
      case "columns":
        return (
          <ColumnsBlock
            block={block}
            key={block.id}
            layout={resolved.options.layout}
            renderBlock={renderBlock}
          />
        );
      case "divider":
        return <DividerBlock key={block.id} />;
      case "spacer":
        return (
          <SpacerBlock
            block={block}
            key={block.id}
          />
        );
      default:
        // Page breaks only affect the PDF; sidebar blocks never reach this frame.
        return null;
    }
  };

  return (
    <article
      className={cn(
        "flex flex-col bg-white text-nox-noir",
        classes.paper,
        className,
      )}
    >
      {logo ? (
        <header
          className={cn(
            classes.header,
            isCompact && "px-5! py-4!",
            "flex items-center justify-between",
            isPrint ? "gap-6" : isCompact ? "gap-4" : "gap-4 sm:gap-6",
          )}
        >
          {logo.align === "start" ? logoElement : null}
          <div className="min-w-0 flex-1">{heading}</div>
          {logo.align === "end" ? logoElement : null}
        </header>
      ) : (
        <header className={cn(classes.header, isCompact && "px-5! py-4!")}>
          {heading}
        </header>
      )}
      <div className={cn(classes.body, isCompact && "p-5!")}>
        {resolved.body.map(renderBlock)}
      </div>
    </article>
  );
};

export default StandardFrame;
