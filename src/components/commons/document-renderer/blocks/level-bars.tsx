import type { ResolvedLevelItem } from "@/lib/template-engine";
import { cn } from "@/lib/utils";

import type { SidebarRenderContext } from "../render-context";

export interface LevelBarsProps {
  context: SidebarRenderContext;
  items: ResolvedLevelItem[];
}

/** Names with a level bar each, exposed to screen readers as meters. */
export const LevelBars = ({ context, items }: LevelBarsProps) => {
  const isCompact = context.options.density === "compact";

  return (
    <ul className="grid gap-3">
      {items.map((item, index) => (
        <li
          className="cv-skill-bar min-w-0"
          key={index}
        >
          <p
            className={cn(
              "break-words font-medium text-nox-noir",
              isCompact ? "text-xs" : "text-sm",
            )}
          >
            {item.name}
          </p>
          <div
            aria-label={`${item.name}: ${item.level}%`}
            aria-valuemax={100}
            aria-valuemin={0}
            aria-valuenow={item.level}
            className={cn(
              "mt-1 w-full overflow-hidden rounded-full",
              context.classes.barTrack,
            )}
            role="meter"
          >
            <div
              className={cn("h-full rounded-full", context.classes.barFill)}
              style={{ width: `${item.level}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
};

export default LevelBars;
