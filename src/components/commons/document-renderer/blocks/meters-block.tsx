import type { ResolvedBlock } from "@/lib/template-engine";

import type { SidebarRenderContext } from "../render-context";
import { LevelBars } from "./level-bars";
import { SidebarSection } from "./sidebar-section";

export interface MetersBlockProps {
  block: Extract<ResolvedBlock, { kind: "meters" }>;
  context: SidebarRenderContext;
}

/** A list shown as level bars (languages). */
export const MetersBlock = ({ block, context }: MetersBlockProps) => (
  <SidebarSection
    context={context}
    heading={block.heading}
  >
    <LevelBars
      context={context}
      items={block.items}
    />
  </SidebarSection>
);

export default MetersBlock;
