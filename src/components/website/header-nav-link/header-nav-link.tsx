import { CaretDownIcon } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";

import type { WebsiteNavItem } from "@/lib/website/navigation";

export interface HeaderNavLinkProps {
  item: WebsiteNavItem;
}

const linkClassName =
  "font-title text-sm font-semibold text-white/70 transition-colors hover:text-golden-harvest";

/**
 * One link in the desktop bar. An item with `children` also opens a dropdown
 * of sub-links on hover or keyboard focus (pure CSS, so it stays a server
 * component and works without JavaScript). The top-level label still links to
 * its own page.
 */
export const HeaderNavLink = ({ item }: HeaderNavLinkProps) => {
  if (!item.children?.length) {
    return (
      <Link
        className={linkClassName}
        href={item.href}
      >
        {item.label}
      </Link>
    );
  }

  return (
    <div className="header-nav-link group flex h-20 items-center">
      <Link
        className={`${linkClassName} inline-flex items-center gap-1 py-2`}
        href={item.href}
      >
        {item.label}
        <CaretDownIcon
          aria-hidden
          className="transition-transform group-focus-within:rotate-180 group-hover:rotate-180"
          size={12}
          weight="bold"
        />
      </Link>

      {/*
        Positioned against the fixed header, not the link, so the panel is
        centred on the page at any width. The link fills the header's height and
        `pt-2` bridges the rest, so the pointer can travel from label to panel.
        Nine items fill three columns of three, read down each column.
      */}
      <div className="invisible absolute left-1/2 top-full z-50 w-[min(60rem,calc(100vw-2rem))] -translate-x-1/2 pt-2 opacity-0 transition-opacity group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
        <ul className="grid grid-flow-col grid-rows-3 gap-1 rounded-box border border-white/12 bg-nox-noir p-2 shadow-soft">
          {item.children.map((child, index) => (
            <li key={child.href}>
              <Link
                className="group/item flex gap-3 rounded-field px-3 py-2.5 transition-colors hover:bg-white/10 focus-visible:bg-white/10"
                href={child.href}
              >
                <span
                  aria-hidden
                  className="font-title text-xs font-bold leading-5 tabular-nums text-white/45 transition-colors group-hover/item:text-golden-harvest group-focus-visible/item:text-golden-harvest"
                >
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="min-w-0">
                  <span className="block font-title text-sm font-semibold text-white transition-colors group-hover/item:text-golden-harvest group-focus-visible/item:text-golden-harvest">
                    {child.label}
                  </span>
                  {child.description ? (
                    <span className="mt-0.5 block text-sm leading-5 text-white/55">
                      {child.description}
                    </span>
                  ) : null}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};
