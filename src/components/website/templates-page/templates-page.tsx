import { ConversionCta } from "@/components/website/conversion-cta/conversion-cta";
import { DeviceBrowser } from "@/components/website/device-browser/device-browser";
import { MarketplaceShowcase } from "@/components/website/marketplace-showcase/marketplace-showcase";
import { PageHero } from "@/components/website/page-hero/page-hero";
import { StyleSwitcher } from "@/components/website/style-switcher/style-switcher";
import { WebsitePage } from "@/components/website/website-page/website-page";
import { appScreens } from "@/lib/website/app-screens";

/**
 * Everything about the template catalog: real templates to preview, then the
 * styles each document comes in. The homepage only points here.
 */
export const TemplatesPage = () => (
  <WebsitePage className="templates-page">
    <PageHero
      description="Invoices, quotations, contracts, proposals and more, each in a range of styles. Preview any template, then save the ones you like."
      eyebrow="Templates"
      highlight="ready to start."
      primaryAction={{ href: "/sign-up", label: "Create a free account" }}
      secondaryAction={{ href: "/marketplace", label: "Open the marketplace" }}
      title="Every business document, ready to start."
      visual={
        <DeviceBrowser
          alt={appScreens.marketplace.alt}
          height={appScreens.marketplace.height}
          priority
          sizes="(min-width: 1024px) 50vw, 90vw"
          src={appScreens.marketplace.src}
          url="dokiments.com/marketplace"
          width={appScreens.marketplace.width}
        />
      }
    />
    <MarketplaceShowcase />
    <StyleSwitcher />
    <ConversionCta
      description="Create a free account, save the templates that fit, and turn them into documents."
      placement="templates_page"
      title="Found your template? Start your first document."
    />
  </WebsitePage>
);
