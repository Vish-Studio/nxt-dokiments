import type { ResolvedBlock } from "@/lib/template-engine";
import { cn } from "@/lib/utils";

import type { StandardRenderContext } from "../render-context";
import { MarkedText } from "./marked-text";

export interface PartiesBlockProps {
  block: Extract<ResolvedBlock, { kind: "parties" }>;
  context: StandardRenderContext;
}

/** The party columns (From and To, or the NDA's two parties), two per row. */
export const PartiesBlock = ({ block, context }: PartiesBlockProps) => {
  const isCompact = context.options.density === "compact";

  return (
    <dl className="template-parties mb-8 grid grid-cols-2 gap-6 break-words [overflow-wrap:anywhere]">
      {block.columns.map((column) => (
        <div
          className="min-w-0"
          key={column.label}
        >
          <dt
            className={cn(context.classes.label, isCompact && "text-[11px]!")}
          >
            {column.label}
          </dt>
          <dd
            className={cn(
              "mt-2 space-y-1 whitespace-pre-line",
              isCompact ? "text-xs" : "text-sm",
            )}
          >
            {column.rows.map((row) => (
              <p
                className={cn(
                  row.isFirst ? "font-semibold" : "text-nox-noir/70",
                  row.isEmpty && "italic text-nox-noir/35",
                )}
                key={row.key}
              >
                <MarkedText
                  isHighlighted={row.isHighlighted}
                  text={row.text}
                />
              </p>
            ))}
          </dd>
        </div>
      ))}
    </dl>
  );
};

export default PartiesBlock;
