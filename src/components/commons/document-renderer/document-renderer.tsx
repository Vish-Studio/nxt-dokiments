import type { ResolvedDocument } from "@/lib/template-engine";

import { SidebarFrame } from "./frames/sidebar-frame";
import { StandardFrame } from "./frames/standard-frame";
import type { DocumentSlots } from "./render-context";

export interface DocumentRendererProps {
  /** Added to the page's root `article` (the export removes its border). */
  className?: string;
  /** The output of `resolve()`: everything to print, already decided. */
  resolved: ResolvedDocument;
  /** Content replacing a field's value, by field key (the recipient's signing input). */
  slots?: DocumentSlots;
}

/**
 * Draws a resolved document as HTML.
 *
 * It holds no state and no hooks and makes no value decisions, so it renders
 * the same in a server component, a client component, a thumbnail or the
 * off-screen node the PDF export captures.
 *
 * @example
 * <DocumentRenderer resolved={resolve({ definition, templateName, theme, typeName, values })} />
 */
export const DocumentRenderer = ({
  className,
  resolved,
  slots,
}: DocumentRendererProps) =>
  resolved.frame === "standard" ? (
    <StandardFrame
      className={className}
      resolved={resolved}
      slots={slots}
    />
  ) : (
    <SidebarFrame
      className={className}
      resolved={resolved}
      slots={slots}
    />
  );

export default DocumentRenderer;
