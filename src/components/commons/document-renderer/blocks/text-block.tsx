import type { ResolvedBlock } from "@/lib/template-engine";
import { cn } from "@/lib/utils";

import type { StandardRenderContext } from "../render-context";

export interface TextBlockProps {
  block: Extract<ResolvedBlock, { kind: "text" }>;
  context: Pick<StandardRenderContext, "classes" | "options">;
}

/** Fixed copy written by the template's author, with fields filled in. */
export const TextBlock = ({ block, context }: TextBlockProps) => {
  const isCompact = context.options.density === "compact";

  return (
    <section className="mt-6 break-words">
      {block.heading ? (
        <h3
          className={cn(context.classes.sectionTitle, isCompact && "text-xs")}
        >
          {block.heading}
        </h3>
      ) : null}
      <p
        className={cn(
          "whitespace-pre-line text-nox-noir/80",
          block.heading && "mt-2",
          isCompact ? "text-xs leading-5" : "text-sm leading-6",
        )}
      >
        {block.text}
      </p>
    </section>
  );
};

export default TextBlock;
