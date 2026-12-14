"use client";

import { ListIcon } from "@phosphor-icons/react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

import { toAnalyticsAttributes } from "@/lib/analytics/events";
import { LinkButton } from "@/components/commons/link-button/link-button";
import { HeaderNavLink } from "@/components/website/header-nav-link/header-nav-link";
import { MobileNav } from "@/components/website/mobile-nav/mobile-nav";
import { headerNavItems as navItems } from "@/lib/website/navigation";
import { useAuthStore } from "@/stores/auth-store";

export interface HeaderProps {
  showAuthActions?: boolean;
}

export const Header = ({ showAuthActions = true }: HeaderProps) => {
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const isAuthenticated = useAuthStore(
    (state) => state.status === "authenticated",
  );

  return (
    <>
      <header className="fixed top-0 left-0 right-0 z-40 bg-nox-noir text-white">
        <div className="mx-auto flex h-20 max-w-8xl items-center justify-between gap-3 md:gap-6 px-5 sm:px-8 lg:px-10">
          <div className="flex items-center gap-3">
            <button
              aria-label="Open navigation"
              className="flex size-10 items-center justify-center rounded-full text-white transition-colors hover:bg-white/16 lg:hidden"
              onClick={() => setIsMobileNavOpen(true)}
              type="button"
            >
              <ListIcon
                aria-hidden
                size={22}
                weight="bold"
              />
            </button>

            <Link
              className="flex items-center gap-3"
              href="/"
              aria-label="Dokiments home"
            >
              <Image
                alt="Dokiments logo"
                className="h-[23px] w-[150px]"
                height={23}
                priority
                src={"/images/svg/logo-white.svg"}
                width={150}
              />
            </Link>
          </div>
          <nav
            className="hidden items-center gap-7 lg:flex"
            aria-label="Website navigation"
          >
            {navItems.map((item) => (
              <HeaderNavLink
                item={item}
                key={item.href}
              />
            ))}
          </nav>

          {showAuthActions ? (
            <div className="flex items-center gap-2">
              {isAuthenticated ? (
                <LinkButton
                  className="inline-flex! whitespace-nowrap"
                  href="/dashboard"
                  icon={null}
                  size="sm"
                  variant="accent"
                >
                  Dashboard
                </LinkButton>
              ) : (
                <>
                  <LinkButton
                    analytics={{
                      event: "cta_click",
                      params: { placement: "header_mobile_sign_up" },
                    }}
                    className="lg:hidden!"
                    href="/sign-up"
                    icon={null}
                    size="sm"
                    variant="accent"
                  >
                    Try for free
                  </LinkButton>
                  <Link
                    className="hidden whitespace-nowrap px-2 font-title text-sm font-bold text-white/70 transition hover:text-white lg:inline-block"
                    href="/sign-in"
                    {...toAnalyticsAttributes({
                      event: "cta_click",
                      params: { placement: "header_desktop" },
                    })}
                  >
                    Sign in
                  </Link>
                  <LinkButton
                    analytics={{
                      event: "cta_click",
                      params: { placement: "header_desktop_sign_up" },
                    }}
                    className="!hidden lg:inline-flex!"
                    href="/sign-up"
                    icon={null}
                    size="sm"
                    variant="accent"
                  >
                    Try for free
                  </LinkButton>
                </>
              )}
            </div>
          ) : null}
        </div>
      </header>
      <MobileNav
        isAuthenticated={isAuthenticated}
        isOpen={isMobileNavOpen}
        items={navItems}
        onClose={() => setIsMobileNavOpen(false)}
      />
    </>
  );
};
