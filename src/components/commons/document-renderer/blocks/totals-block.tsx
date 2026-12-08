import type { ResolvedBlock } from "@/lib/template-engine";
import { cn } from "@/lib/utils";

import type { StandardRenderContext } from "../render-context";
import { MarkedText } from "./marked-text";

export interface TotalsBlockProps {
  block: Extract<ResolvedBlock, { kind: "totals" }>;
  context: StandardRenderContext;
}

/**
 * The totals rows, right-aligned. They share one `data-pdf-keep` group, so
 * the PDF export never splits them across pages.
 */
export const TotalsBlock = ({ block, context }: TotalsBlockProps) => {
  const { density, showPlaceholders } = context.options;
  const isCompact = density === "compact";
  const emptyClassName = showPlaceholders ? "italic text-nox-noir/35" : "";

  return block.rows.map((row, index) => (
    <section
      className={cn(
        "ml-auto flex w-full max-w-sm items-baseline justify-between gap-6 border-t border-steel-mist py-2.5 wrap-break-word",
        index === 0 && "mt-6",
      )}
      data-pdf-keep="totals"
      key={row.key}
    >
      <h3 className={cn(context.classes.sectionTitle, isCompact && "text-xs")}>
        {row.label}
      </h3>
      <p
        className={cn(
          "text-right tabular-nums",
          isCompact ? "text-xs" : "text-sm",
          row.isEmpty ? emptyClassName : "text-nox-noir/80",
        )}
      >
        <MarkedText
          isHighlighted={row.isHighlighted}
          text={row.text}
        />
      </p>
    </section>
  ));
};

export default TotalsBlock;
