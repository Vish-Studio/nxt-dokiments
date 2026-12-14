import { CaretDownIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { useId, useState } from "react";

import { cn } from "@/lib/utils";
import type { WebsiteNavItem } from "@/lib/website/navigation";

export interface MobileNavGroupProps {
  /** Whether the drawer is open. Each new opening starts collapsed. */
  isDrawerOpen: boolean;
  /** A top-level link with `children`. */
  item: WebsiteNavItem;
  /** Closes the drawer when a link is followed. */
  onNavigate?: () => void;
  /** The item's place in the menu, shown as `01`. */
  position: number;
}

const formatPosition = (position: number) => String(position).padStart(2, "0");

/**
 * A phone menu row that opens to show its sub-links, numbered, so a long list
 * (the features) does not bury the rest of the menu. Closed to begin with; the
 * item's own page is the first link inside.
 */
export const MobileNavGroup = ({
  isDrawerOpen,
  item,
  onNavigate,
  position,
}: MobileNavGroupProps) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [wasDrawerOpen, setWasDrawerOpen] = useState(isDrawerOpen);
  const listId = useId();

  if (isDrawerOpen !== wasDrawerOpen) {
    setWasDrawerOpen(isDrawerOpen);

    if (isDrawerOpen) {
      setIsExpanded(false);
    }
  }

  return (
    <div className="mobile-nav-group border-b border-white/12">
      <button
        aria-controls={listId}
        aria-expanded={isExpanded}
        className="group flex w-full items-center justify-between py-3 text-left font-title text-2xl font-bold text-white transition-colors hover:text-golden-harvest"
        onClick={() => setIsExpanded((expanded) => !expanded)}
        type="button"
      >
        <span className="inline-flex items-center gap-2">
          {item.label}
          <CaretDownIcon
            aria-hidden
            className={cn(
              "transition-transform motion-reduce:transition-none",
              isExpanded && "rotate-180",
            )}
            size={16}
            weight="bold"
          />
        </span>
        <span
          aria-hidden
          className="text-sm text-white/45 transition-colors group-hover:text-golden-harvest"
        >
          {formatPosition(position)}
        </span>
      </button>
      <ul
        className="mb-3 grid gap-0.5 border-l border-white/16 pl-4"
        hidden={!isExpanded}
        id={listId}
      >
        <li>
          <Link
            className="block py-2 font-title text-base font-bold text-golden-harvest"
            href={item.href}
            onClick={onNavigate}
          >
            All {item.label.toLowerCase()}
          </Link>
        </li>
        {item.children?.map((child, index) => (
          <li key={child.href}>
            <Link
              className="flex items-baseline gap-3 py-2 font-title text-base font-semibold text-white/65 transition-colors hover:text-golden-harvest"
              href={child.href}
              onClick={onNavigate}
            >
              <span
                aria-hidden
                className="text-xs font-bold tabular-nums text-white/45"
              >
                {formatPosition(index + 1)}
              </span>
              {child.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
};
