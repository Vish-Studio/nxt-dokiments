import type { ResolvedBlock } from "@/lib/template-engine";
import { cn } from "@/lib/utils";

import type { StandardRenderContext } from "../render-context";
import { MarkedText } from "./marked-text";

export interface FieldBlockProps {
  block: Extract<ResolvedBlock, { kind: "field" }>;
  context: StandardRenderContext;
}

/**
 * One field as a section: its heading, then its value with line breaks
 * kept. A filled sender signature is drawn in the signature font. A slot
 * for the field's key replaces the value (the recipient's signing input).
 */
export const FieldBlock = ({ block, context }: FieldBlockProps) => {
  const { density, showPlaceholders } = context.options;
  const isCompact = density === "compact";
  const emptyClassName = showPlaceholders ? "italic text-nox-noir/35" : "";
  const { field } = block;

  return (
    <section className="mt-6 break-words">
      <h3
        className={cn(
          context.classes.sectionTitle,
          isCompact && "text-xs",
          block.heading.hidden && "sr-only",
        )}
      >
        {block.heading.text}
      </h3>
      {context.slots?.[field.key] ?? (
        <p
          className={cn(
            "mt-2 whitespace-pre-line",
            block.style === "signature"
              ? cn(
                  "font-signature text-nox-noir",
                  isCompact ? "text-xl leading-6" : "text-3xl leading-9",
                )
              : cn(
                  isCompact ? "text-xs leading-5" : "text-sm leading-6",
                  field.isEmpty ? emptyClassName : "text-nox-noir/80",
                ),
          )}
        >
          <MarkedText
            isHighlighted={field.isHighlighted}
            text={field.text}
          />
        </p>
      )}
    </section>
  );
};

export default FieldBlock;
