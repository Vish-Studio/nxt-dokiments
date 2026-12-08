import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

import type { SidebarRenderContext } from "../render-context";

export interface SidebarSectionProps {
  children: ReactNode;
  context: SidebarRenderContext;
  heading: string;
}

/** A titled section of the sidebar frame's main column or aside. */
export const SidebarSection = ({
  children,
  context,
  heading,
}: SidebarSectionProps) => (
  <section className="cv-section break-words">
    <h3
      className={cn(
        context.classes.sectionTitle,
        context.options.density === "compact" && "text-xs!",
      )}
    >
      {heading}
    </h3>
    <div className="mt-3">{children}</div>
  </section>
);

export default SidebarSection;
