import type { ResolvedBlock } from "@/lib/template-engine";
import { cn } from "@/lib/utils";

import type { StandardRenderContext } from "../render-context";
import { MarkedText } from "./marked-text";

export interface FieldGridBlockProps {
  block: Extract<ResolvedBlock, { kind: "fieldGrid" }>;
  context: StandardRenderContext;
}

/**
 * Short fields as label and value pairs: two columns in print and from
 * `sm` up, one on phones.
 */
export const FieldGridBlock = ({ block, context }: FieldGridBlockProps) => {
  const { density, layout, showPlaceholders } = context.options;
  const isCompact = density === "compact";
  const emptyClassName = showPlaceholders ? "italic text-nox-noir/35" : "";

  return (
    <dl
      className={cn(
        "grid gap-4",
        layout === "print" ? "grid-cols-2" : "sm:grid-cols-2",
      )}
    >
      {block.fields.map((field) => (
        <div
          className="grid gap-1"
          key={field.key}
        >
          <dt
            className={cn(context.classes.label, isCompact && "text-[11px]!")}
          >
            {field.label}
          </dt>
          <dd
            className={cn(
              isCompact ? "text-xs" : "text-sm",
              field.isEmpty ? emptyClassName : "font-medium",
            )}
          >
            <MarkedText
              isHighlighted={field.isHighlighted}
              text={field.text}
            />
          </dd>
        </div>
      ))}
    </dl>
  );
};

export default FieldGridBlock;
