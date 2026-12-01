"use client";

import type { ReactNode } from "react";
import { useEffect, useState } from "react";

import { AuthGuard } from "@/components/commons/auth-guard/auth-guard";
import { Toaster } from "@/components/commons/toaster/toaster";
import { ContentContainer } from "@/components/dashboard/content-container/content-container";
import { MobilePageHeader } from "@/components/dashboard/mobile-page-header/mobile-page-header";
import { NotificationBell } from "@/components/dashboard/notification-bell/notification-bell";
import { RefreshButton } from "@/components/dashboard/refresh-button/refresh-button";
import { OnboardingLauncher } from "@/components/dashboard/onboarding-launcher/onboarding-launcher";
import type {
  PageBannerTone,
  PageBannerVariant,
} from "@/components/dashboard/page-banner/page-banner";
import { PageBanner } from "@/components/dashboard/page-banner/page-banner";
import { PromoStatusBanner } from "@/components/dashboard/promo-status-banner/promo-status-banner";
import { PublicLaunchBanner } from "@/components/dashboard/public-launch-banner/public-launch-banner";
import Sidebar, { type SidebarArea } from "@/components/dashboard/sidebar/sidebar";
import { VerifyEmailNotice } from "@/components/dashboard/verify-email-notice/verify-email-notice";
import { documentSharingEnabled } from "@/lib/sharing/feature-flag";
import { type PageBack, useUiStore } from "@/stores/ui-store";

export type AppShellProps = {
  activeItem?: string;
  /**
   * `admin` swaps the sidebar for the admin portal's navigation and leaves out
   * the customer-facing banners (promo, launch, verify email, onboarding).
   * Defaults to `app`.
   */
  area?: SidebarArea;
  /**
   * Sub-page routes: a back arrow before the title in the top bar, e.g.
   * `{ href: "/my-documents", label: "Companies" }`. Content can override it
   * (and the title) at runtime with `usePageHeader`.
   */
  back?: PageBack;
  children?: ReactNode;
  headerContent?: ReactNode;
  description?: string;
  bannerTone?: PageBannerTone;
  bannerVariant?: PageBannerVariant;
  showBanner?: boolean;
  title?: string;
};

type PageTheme = {
  tone: PageBannerTone;
  variant?: PageBannerVariant;
};

const pageThemes: Record<string, PageTheme> = {
  // Black, like the app chrome, so the golden welcome card stands out below it.
  Dashboard: { tone: "noir" },
  "My Documents": { tone: "purple" },
  "My Templates": {
    tone: "pink",
  },
  "My Clients": { tone: "blue" },
  Marketplace: { tone: "teal" },
  Subscription: {
    tone: "purple",
  },
  Settings: { tone: "golden" },
  // Admin portal: each area keeps the tone of the app page it looks after.
  Overview: { tone: "noir" },
  Users: { tone: "blue" },
  Plans: { tone: "purple" },
  Invoices: { tone: "purple" },
  Templates: { tone: "pink" },
  "Marketplace banner": { tone: "teal" },
  Documents: { tone: "purple" },
  Sharing: { tone: "teal" },
  Feedback: { tone: "golden" },
  Newsletter: { tone: "teal" },
  Promotions: { tone: "golden" },
  Notifications: { tone: "blue" },
  System: { tone: "mist" },
  "Audit log": { tone: "noir" },
};

export const AppShell = ({
  activeItem = "Dashboard",
  area = "app",
  back,
  bannerTone,
  bannerVariant,
  children,
  headerContent,
  showBanner = true,
  title = "Dashboard",
}: AppShellProps) => {
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const isSidebarCollapsed = useUiStore((state) => state.isSidebarCollapsed);
  const toggleSidebar = useUiStore((state) => state.toggleSidebar);
  const pageHeader = useUiStore((state) => state.pageHeader);
  const resolvedTitle = pageHeader?.title ?? title;
  const resolvedBack = pageHeader?.back ?? back;

  const theme = pageThemes[activeItem] ?? {
    tone: "golden" as PageBannerTone,
  };
  const resolvedTone = bannerTone ?? theme.tone;
  const resolvedVariant = bannerVariant ?? theme.variant ?? "solid";
  const isDashboardHome = activeItem === "Dashboard";
  const isAdmin = area === "admin";

  useEffect(() => {
    const themeColor = document.querySelector<HTMLMetaElement>(
      'meta[name="theme-color"]',
    );
    const previousThemeColor = themeColor?.content;
    const previousHtmlBackground =
      document.documentElement.style.backgroundColor;
    const previousBodyBackground = document.body.style.backgroundColor;
    const colors = getComputedStyle(document.documentElement);
    const nextColor = colors
      .getPropertyValue(
        isMobileSidebarOpen ? "--color-nox-noir" : "--color-app-panel",
      )
      .trim();

    if (themeColor) {
      themeColor.content = nextColor;
    }
    document.documentElement.style.backgroundColor = nextColor;
    document.body.style.backgroundColor = nextColor;

    return () => {
      if (themeColor && previousThemeColor) {
        themeColor.content = previousThemeColor;
      }
      document.documentElement.style.backgroundColor = previousHtmlBackground;
      document.body.style.backgroundColor = previousBodyBackground;
    };
  }, [isMobileSidebarOpen]);

  return (
    <AuthGuard>
      {/* Exactly one screen tall, never taller: only ContentContainer scrolls,
          so the page itself can't scroll as well (two scrolls on phones). */}
      <main className="h-dvh overflow-hidden bg-app-chrome text-nox-noir">
        <div className="flex h-dvh w-full overflow-hidden bg-app-chrome">
          <Sidebar
            activeItem={activeItem}
            area={area}
            isCollapsed={isSidebarCollapsed}
            isMobileOpen={isMobileSidebarOpen}
            onCloseMobile={() => setIsMobileSidebarOpen(false)}
            onToggleCollapse={toggleSidebar}
          />

          {isMobileSidebarOpen ? (
            <button
              aria-label="Close navigation"
              className="fixed inset-0 z-60 bg-app-chrome/55 lg:hidden"
              onClick={() => setIsMobileSidebarOpen(false)}
              type="button"
            />
          ) : null}

          <section className="flex h-dvh min-w-0 flex-1 flex-col overflow-hidden bg-app-chrome">
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-app-panel lg:mr-4 lg:mb-4 lg:mt-4 lg:rounded-4xl">
              <ContentContainer>
                <MobilePageHeader
                  actions={
                    <div className="flex items-center gap-2">
                      <RefreshButton
                        tone={isDashboardHome || resolvedTone === "noir" ? "dark" : "light"}
                      />
                      <NotificationBell
                        tone={isDashboardHome || resolvedTone === "noir" ? "dark" : "light"}
                      />
                    </div>
                  }
                  back={resolvedBack}
                  onOpenNavigation={() => setIsMobileSidebarOpen(true)}
                  showSettingsLink
                  title={resolvedTitle}
                  tone={isDashboardHome ? "noir" : resolvedTone}
                  variant={resolvedVariant}
                />
                {showBanner ? (
                  <PageBanner
                    actions={
                      <div className="flex items-center gap-2">
                        <RefreshButton
                          tone={resolvedTone === "noir" ? "dark" : "light"}
                        />
                        <NotificationBell
                          tone={resolvedTone === "noir" ? "dark" : "light"}
                        />
                      </div>
                    }
                    className="hidden lg:flex"
                    footer={headerContent}
                    back={resolvedBack}
                    showSettingsLink
                    title={resolvedTitle}
                    tone={resolvedTone}
                    variant={resolvedVariant}
                  />
                ) : null}
                {isAdmin ? null : (
                  <>
                    <PromoStatusBanner />
                    <PublicLaunchBanner />
                    {documentSharingEnabled ? <VerifyEmailNotice /> : null}
                  </>
                )}
                {children}
              </ContentContainer>
              {isAdmin ? null : <OnboardingLauncher />}
            </div>
          </section>
        </div>
      </main>
      <Toaster />
    </AuthGuard>
  );
};

export default AppShell;
