import { XIcon } from "@phosphor-icons/react";
import Image from "next/image";
import Link from "next/link";

import { LinkButton } from "@/components/commons/link-button/link-button";
import { MobileNavGroup } from "@/components/website/mobile-nav-group/mobile-nav-group";
import { SignInPrompt } from "@/components/website/sign-in-prompt/sign-in-prompt";
import type { WebsiteNavItem } from "@/lib/website/navigation";

export type MobileNavProps = {
  forceVisible?: boolean;
  isAuthenticated?: boolean;
  isOpen?: boolean;
  items: WebsiteNavItem[];
  onClose?: () => void;
};

export const MobileNav = ({
  forceVisible = false,
  isAuthenticated = false,
  isOpen = false,
  items,
  onClose,
}: MobileNavProps) => {
  const isVisible = forceVisible || isOpen;

  return (
    <div
      aria-hidden={!isOpen}
      className={[
        "fixed inset-0 z-50 text-white transition",
        forceVisible ? "" : "lg:hidden",
        isVisible ? "pointer-events-auto" : "pointer-events-none",
      ].join(" ")}
      data-testid="mobile-nav"
    >
      <button
        aria-label="Close navigation"
        className={[
          "absolute inset-0 bg-nox-noir/62 transition-opacity duration-300",
          isVisible ? "opacity-100" : "opacity-0",
        ].join(" ")}
        onClick={onClose}
        type="button"
      />

      <aside
        className={[
          "relative flex h-full w-[min(88vw,24rem)] flex-col bg-nox-noir px-5 py-5 shadow-soft transition-transform duration-500 ease-out",
          isVisible ? "translate-x-0" : "-translate-x-full",
        ].join(" ")}
      >
        <div className="flex items-center justify-start gap-3">
          <button
            aria-label="Close navigation"
            className="flex size-10 items-center justify-center rounded-full  text-white transition-colors hover:bg-white/16"
            onClick={onClose}
            type="button"
          >
            <XIcon
              aria-hidden
              size={22}
              weight="bold"
            />
          </button>

          <Link
            aria-label="Dokiments home"
            className="flex items-center gap-3"
            href="/"
            onClick={onClose}
          >
            <Image
              alt="Dokiments logo"
              className="h-[23px] w-[150px]"
              height={23}
              src={"/images/svg/logo-white.svg"}
              width={150}
            />
          </Link>
        </div>

        <nav
          className="-mr-3 mt-6 min-h-0 overflow-y-auto pr-3"
          aria-label="Mobile website navigation"
        >
          {items.map((item, index) =>
            item.children?.length ? (
              <MobileNavGroup
                isDrawerOpen={isOpen}
                item={item}
                key={item.href}
                onNavigate={onClose}
                position={index + 1}
              />
            ) : (
              <div
                className="border-b border-white/12"
                key={item.href}
              >
                <Link
                  className="group flex items-center justify-between py-3 font-title text-2xl font-bold text-white transition-colors hover:text-golden-harvest"
                  href={item.href}
                  onClick={onClose}
                >
                  <span>{item.label}</span>
                  <span className="text-sm text-white/45 transition-colors group-hover:text-golden-harvest">
                    0{index + 1}
                  </span>
                </Link>
              </div>
            ),
          )}
        </nav>

        <div className="mt-auto grid gap-3 pt-5">
          {isAuthenticated ? (
            <LinkButton
              className="w-full"
              href="/dashboard"
              icon={null}
              onClick={onClose}
              size="lg"
              variant="accent"
            >
              Go to my dashboard
            </LinkButton>
          ) : (
            <>
              <LinkButton
                className="w-full"
                href="/sign-up"
                icon={null}
                onClick={onClose}
                size="lg"
                variant="accent"
              >
                Try for free
              </LinkButton>
              <SignInPrompt
                className="text-center"
                onClick={onClose}
                placement="mobile_nav_sign_in"
                tone="dark"
              />
            </>
          )}
        </div>
      </aside>
    </div>
  );
};
