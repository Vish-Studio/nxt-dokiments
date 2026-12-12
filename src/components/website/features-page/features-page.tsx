import { ConversionCta } from "@/components/website/conversion-cta/conversion-cta";
import { DeviceBrowser } from "@/components/website/device-browser/device-browser";
import { featureDetails } from "@/components/website/feature-section/feature-details";
import { FeatureSection } from "@/components/website/feature-section/feature-section";
import { PageHero } from "@/components/website/page-hero/page-hero";
import { WebsitePage } from "@/components/website/website-page/website-page";
import { appScreens } from "@/lib/website/app-screens";
import { websiteFeatures } from "@/lib/website/features";

/**
 * Every feature of the app on one page. Each section's `id` matches an item in
 * the header's Features dropdown (`/features#<id>`).
 */
export const FeaturesPage = () => (
  <WebsitePage className="features-page">
    <PageHero
      description="From the first template to a signed PDF: everything Dokiments does, in the order you use it."
      eyebrow="Features"
      highlight="one workspace."
      primaryAction={{ href: "/sign-up", label: "Create a free account" }}
      secondaryAction={{ href: "/marketplace", label: "Browse templates" }}
      title="Every feature, in one workspace."
      visual={
        <DeviceBrowser
          alt={appScreens.dashboard.alt}
          height={appScreens.dashboard.height}
          priority
          sizes="(min-width: 1024px) 50vw, 90vw"
          src={appScreens.dashboard.src}
          width={appScreens.dashboard.width}
        />
      }
    />

    {websiteFeatures.map((feature, index) => {
      const details = featureDetails[feature.id];

      return details ? (
        <FeatureSection
          details={details}
          id={feature.id}
          key={feature.id}
          reverse={index % 2 === 1}
        />
      ) : null;
    })}

    <ConversionCta
      description="Create a free account and have your first document ready in minutes."
      placement="features_page"
      title="Ready to try every feature?"
    />
  </WebsitePage>
);
