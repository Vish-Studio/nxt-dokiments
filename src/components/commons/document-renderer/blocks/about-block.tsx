import type { ResolvedBlock } from "@/lib/template-engine";
import { cn } from "@/lib/utils";

import type { SidebarRenderContext } from "../render-context";
import { SidebarSection } from "./sidebar-section";

export interface AboutBlockProps {
  block: Extract<ResolvedBlock, { kind: "about" }>;
  context: SidebarRenderContext;
}

/** The CV's short biography, with its own placeholder whenever it is empty. */
export const AboutBlock = ({ block, context }: AboutBlockProps) => {
  const isCompact = context.options.density === "compact";

  return (
    <SidebarSection
      context={context}
      heading={block.heading}
    >
      <p
        className={
          block.isEmpty
            ? cn("italic text-nox-noir/35", isCompact ? "text-xs" : "text-sm")
            : cn(
                "whitespace-pre-line text-nox-noir/80",
                isCompact ? "text-xs leading-5" : "text-sm leading-6",
              )
        }
      >
        {block.text}
      </p>
    </SidebarSection>
  );
};

export default AboutBlock;
