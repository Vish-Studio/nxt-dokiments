import type { ResolvedBlock } from "@/lib/template-engine";
import { cn } from "@/lib/utils";

import type { SidebarRenderContext } from "../render-context";
import { LevelBars } from "./level-bars";
import { SidebarSection } from "./sidebar-section";

export interface SkillsBlockProps {
  block: Extract<ResolvedBlock, { kind: "skills" }>;
  context: SidebarRenderContext;
}

/** Skills as level bars or as chips, as the author chose. */
export const SkillsBlock = ({ block, context }: SkillsBlockProps) => {
  const isCompact = context.options.density === "compact";

  return (
    <SidebarSection
      context={context}
      heading={block.heading}
    >
      {block.display === "chips" ? (
        <ul className="cv-skill-list flex flex-wrap gap-2">
          {block.items.map((item, index) => (
            <li
              className={cn(
                "break-words font-medium",
                context.classes.chip,
                isCompact ? "text-xs" : "text-sm",
              )}
              key={index}
            >
              {item.name}
            </li>
          ))}
        </ul>
      ) : (
        <LevelBars
          context={context}
          items={block.items}
        />
      )}
    </SidebarSection>
  );
};

export default SkillsBlock;
