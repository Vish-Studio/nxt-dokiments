import type { ResolvedBlock, ResolvedDocument } from "@/lib/template-engine";
import { cn } from "@/lib/utils";

import { themeBaseClasses } from "../bases/theme-base-classes";
import { AboutBlock } from "../blocks/about-block";
import { DividerBlock } from "../blocks/divider-block";
import { MetersBlock } from "../blocks/meters-block";
import { ProfileHeaderBlock } from "../blocks/profile-header-block";
import { SkillsBlock } from "../blocks/skills-block";
import { SpacerBlock } from "../blocks/spacer-block";
import { TimelineBlock } from "../blocks/timeline-block";
import type { DocumentSlots, SidebarRenderContext } from "../render-context";

export interface SidebarFrameProps {
  className?: string;
  resolved: Extract<ResolvedDocument, { frame: "sidebar" }>;
  slots?: DocumentSlots;
}

/**
 * The profile page (the CV): a profile header, then a main column and an
 * aside, side by side in print and from `sm` up.
 */
export const SidebarFrame = ({
  className,
  resolved,
  slots,
}: SidebarFrameProps) => {
  const classes = themeBaseClasses[resolved.base].sidebar;
  const context: SidebarRenderContext = {
    classes,
    options: resolved.options,
    slots,
  };
  const isCompact = resolved.options.density === "compact";

  const renderBlock = (block: ResolvedBlock) => {
    switch (block.kind) {
      case "about":
        return (
          <AboutBlock
            block={block}
            context={context}
            key={block.id}
          />
        );
      case "timeline":
        return (
          <TimelineBlock
            block={block}
            context={context}
            key={block.id}
          />
        );
      case "meters":
        return (
          <MetersBlock
            block={block}
            context={context}
            key={block.id}
          />
        );
      case "skills":
        return (
          <SkillsBlock
            block={block}
            context={context}
            key={block.id}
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
        // `field` and `text` blocks in the sidebar arrive with the authoring
        // phase; page breaks only affect the PDF.
        return null;
    }
  };

  return (
    <article
      className={cn(
        "cv-document flex flex-col bg-white text-nox-noir",
        classes.paper,
        className,
      )}
    >
      <ProfileHeaderBlock
        context={context}
        header={resolved.header}
      />
      <div
        className={cn(
          classes.body,
          isCompact && "p-5!",
          "grid gap-8",
          resolved.options.layout === "print"
            ? "grid-cols-[3fr_2fr]"
            : "sm:grid-cols-[3fr_2fr]",
        )}
      >
        <div className="grid min-w-0 content-start gap-6">
          {resolved.main.map(renderBlock)}
        </div>
        <aside className="grid min-w-0 content-start gap-6">
          {resolved.aside.map(renderBlock)}
        </aside>
      </div>
    </article>
  );
};

export default SidebarFrame;
