import { Fragment } from "react";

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
      <header className={cn(classes.header, isCompact && "px-5! py-4!")}>
        <p className={cn(classes.eyebrow, isCompact && "text-[11px]!")}>
          {resolved.header.eyebrow}
        </p>
        <h2 className={cn(classes.title, isCompact && "text-xl!")}>
          {resolved.header.title}
        </h2>
      </header>
      <div className={cn(classes.body, isCompact && "p-5!")}>
        {resolved.body.map(renderBlock)}
      </div>
    </article>
  );
};

export default StandardFrame;
