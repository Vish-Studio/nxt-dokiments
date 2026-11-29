import type { ReactNode } from "react";

import type { ResolvedBlock } from "@/lib/template-engine";
import { cn } from "@/lib/utils";

export interface ColumnsBlockProps {
  block: Extract<ResolvedBlock, { kind: "columns" }>;
  /** Draws one child block; the frame passes its own block view. */
  renderBlock: (block: ResolvedBlock) => ReactNode;
  layout: "print" | "responsive";
}

const ratios = {
  "1:1": { print: "grid-cols-2", responsive: "sm:grid-cols-2" },
  "1:2": { print: "grid-cols-[1fr_2fr]", responsive: "sm:grid-cols-[1fr_2fr]" },
  "2:1": { print: "grid-cols-[2fr_1fr]", responsive: "sm:grid-cols-[2fr_1fr]" },
} as const;

/** Two columns of blocks: side by side in print and from `sm` up, stacked on phones. */
export const ColumnsBlock = ({
  block,
  layout,
  renderBlock,
}: ColumnsBlockProps) => (
  <div className={cn("columns-block grid gap-6", ratios[block.ratio][layout])}>
    {block.columns.map((column, index) => (
      <div
        className="min-w-0"
        key={index}
      >
        {column.map((child) => renderBlock(child))}
      </div>
    ))}
  </div>
);

export default ColumnsBlock;
