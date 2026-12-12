import type { ReactNode } from "react";

import { Footer } from "@/components/website/footer/footer";
import { Header } from "@/components/website/header/header";
import { NewsletterModal } from "@/components/website/newsletter-modal/newsletter-modal";
import { cn } from "@/lib/utils";

export interface WebsitePageProps {
  children: ReactNode;
  className?: string;
}

/**
 * The shared landing-page shell: header, content, footer and the newsletter
 * prompt. The homepage, Features, For students and For companies all render
 * through it, so the chrome never drifts between pages. Sections go inside as
 * children; the first one clears the fixed `h-20` header (`PageHero` does).
 */
export const WebsitePage = ({ children, className }: WebsitePageProps) => (
  <main
    className={cn(
      "website-page min-h-screen bg-white text-nox-noir",
      className,
    )}
  >
    <Header />
    {children}
    <Footer />
    <NewsletterModal />
  </main>
);
