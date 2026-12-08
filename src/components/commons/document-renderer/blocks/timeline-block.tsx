import type { ResolvedBlock } from "@/lib/template-engine";
import { cn } from "@/lib/utils";

import type { SidebarRenderContext } from "../render-context";
import { SidebarSection } from "./sidebar-section";

export interface TimelineBlockProps {
  block: Extract<ResolvedBlock, { kind: "timeline" }>;
  context: SidebarRenderContext;
}

/**
 * A list of entries (jobs, qualifications, certificates): period, title,
 * subtitle and description, each shown only when filled.
 */
export const TimelineBlock = ({ block, context }: TimelineBlockProps) => {
  const isCompact = context.options.density === "compact";

  return (
    <SidebarSection
      context={context}
      heading={block.heading}
    >
      {block.entries.length ? (
        <ul className="grid gap-4">
          {block.entries.map((entry, index) => (
            <li
              className="cv-timeline-item min-w-0 break-words"
              key={index}
            >
              {entry.period ? (
                <p
                  className={cn(
                    context.classes.period,
                    isCompact && "text-[10px]!",
                  )}
                >
                  {entry.period}
                </p>
              ) : null}
              <p
                className={cn(
                  "font-semibold text-nox-noir",
                  isCompact ? "text-xs" : "text-sm",
                )}
              >
                {entry.title}
              </p>
              {entry.subtitle ? (
                <p
                  className={cn(
                    "text-nox-noir/60",
                    isCompact ? "text-xs" : "text-sm",
                  )}
                >
                  {entry.subtitle}
                </p>
              ) : null}
              {entry.description ? (
                <p
                  className={cn(
                    "mt-1 whitespace-pre-line text-nox-noir/80",
                    isCompact ? "text-xs leading-5" : "text-sm leading-6",
                  )}
                >
                  {entry.description}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p
          className={cn(
            "italic text-nox-noir/35",
            isCompact ? "text-xs" : "text-sm",
          )}
        >
          {block.emptyText}
        </p>
      )}
    </SidebarSection>
  );
};

export default TimelineBlock;
