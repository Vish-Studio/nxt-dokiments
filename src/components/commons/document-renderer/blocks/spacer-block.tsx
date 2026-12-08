import type { ResolvedBlock } from "@/lib/template-engine";
import { cn } from "@/lib/utils";

export interface SpacerBlockProps {
  block: Extract<ResolvedBlock, { kind: "spacer" }>;
}

const spacerHeights = { lg: "h-12", md: "h-8", sm: "h-4" } as const;

/** Vertical space between blocks. */
export const SpacerBlock = ({ block }: SpacerBlockProps) => (
  <div
    aria-hidden
    className={cn("spacer-block", spacerHeights[block.size])}
  />
);

export default SpacerBlock;
