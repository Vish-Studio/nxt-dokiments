import { AudienceBenefits } from "@/components/website/audience-benefits/audience-benefits";
import { AudienceSplit } from "@/components/website/audience-split/audience-split";
import { ClientsShowcase } from "@/components/website/clients-showcase/clients-showcase";
import { Confidence } from "@/components/website/confidence/confidence";
import { ConversionCta } from "@/components/website/conversion-cta/conversion-cta";
import { ConversionCtaDocuments } from "@/components/website/conversion-cta-documents/conversion-cta-documents";
import { CvShowcase } from "@/components/website/cv-showcase/cv-showcase";
import { DeviceBrowser } from "@/components/website/device-browser/device-browser";
import { Faq } from "@/components/website/faq/faq";
import { featureDetails } from "@/components/website/feature-section/feature-details";
import { FeatureSection } from "@/components/website/feature-section/feature-section";
import { FeatureTabs } from "@/components/website/feature-tabs/feature-tabs";
import { Hero } from "@/components/website/hero/hero";
import { MarketplaceShowcase } from "@/components/website/marketplace-showcase/marketplace-showcase";
import { MobileShowcase } from "@/components/website/mobile-showcase/mobile-showcase";
import { PageHero } from "@/components/website/page-hero/page-hero";
import { Pricing } from "@/components/website/pricing/pricing";
import { SignShowcase } from "@/components/website/sign-showcase/sign-showcase";
import { StyleSwitcher } from "@/components/website/style-switcher/style-switcher";
import { TemplateStrip } from "@/components/website/template-strip/template-strip";
import { Testimonials } from "@/components/website/testimonials/testimonials";
import { UseCases } from "@/components/website/use-cases/use-cases";
import { Workflow } from "@/components/website/workflow/workflow";
import { clean, withContent } from "@/lib/cms/merge";
import { iconFor } from "@/lib/cms/icons";
import type {
  AudienceBenefitsContent,
  AudienceSplitContent,
  CmsBlock,
  ConfidenceContent,
  ConversionCtaContent,
  FaqContent,
  FeatureListContent,
  FeatureTabsContent,
  HeroContent,
  MarketplaceShowcaseContent,
  PageHeroContent,
  PointsContent,
  PricingContent,
  StepsContent,
  StyleSwitcherContent,
  TemplateStripContent,
  TestimonialsContent,
  UseCasesContent,
} from "@/lib/cms/types";
import { documentSharingEnabled } from "@/lib/sharing/feature-flag";
import type { PlanPricing } from "@/lib/subscription/plans";
import { appScreens, type AppScreen } from "@/lib/website/app-screens";
import { studentCvValues } from "@/lib/website/student-cv";

export interface BlockViewProps {
  block: CmsBlock;
  /** The visible plans for a pricing block; the plans in code when left out. */
  plans?: PlanPricing[];
}

// The picture beside a page hero, by the name the editor picks.
const heroScreens: Record<string, { screen: AppScreen; url?: string }> = {
  cv: { screen: appScreens.cv, url: "dokiments.com/my-documents" },
  dashboard: { screen: appScreens.dashboard },
  documents: {
    screen: appScreens.documents,
    url: "dokiments.com/my-documents",
  },
  marketplace: {
    screen: appScreens.marketplace,
    url: "dokiments.com/marketplace",
  },
};

const heroActions = (
  label?: string | null,
  href?: string | null,
): { href: string; label: string } | undefined =>
  label && href ? { href, label } : undefined;

/**
 * One section of a page. The block's `_template` picks the component; the
 * block's fields are the words, laid over the defaults kept in code.
 */
export const BlockView = ({ block, plans }: BlockViewProps) => {
  switch (block._template) {
    case "hero":
      return <Hero content={block as unknown as HeroContent} />;
    case "workflow":
      return <Workflow content={block as unknown as StepsContent} />;
    case "featureTabs":
      return <FeatureTabs content={block as unknown as FeatureTabsContent} />;
    case "confidence":
      return <Confidence content={block as unknown as ConfidenceContent} />;
    case "audienceSplit":
      return (
        <AudienceSplit content={block as unknown as AudienceSplitContent} />
      );
    case "mobileShowcase":
      return <MobileShowcase content={block as unknown as PointsContent} />;
    case "cvShowcase":
      return <CvShowcase content={block as unknown as PointsContent} />;
    case "clientsShowcase":
      return <ClientsShowcase content={block as unknown as PointsContent} />;
    case "signShowcase":
      // Never promote sharing while it is switched off.
      return documentSharingEnabled ? (
        <SignShowcase content={block as unknown as PointsContent} />
      ) : null;
    case "testimonials":
      return <Testimonials content={block as unknown as TestimonialsContent} />;
    case "pricing":
      return (
        <Pricing
          content={block as unknown as PricingContent}
          plans={plans}
        />
      );
    case "faq":
      return <Faq content={block as unknown as FaqContent} />;
    case "templateStrip":
      return (
        <TemplateStrip content={block as unknown as TemplateStripContent} />
      );
    case "marketplaceShowcase":
      return (
        <MarketplaceShowcase
          content={block as unknown as MarketplaceShowcaseContent}
        />
      );
    case "styleSwitcher":
      return (
        <StyleSwitcher content={block as unknown as StyleSwitcherContent} />
      );
    case "conversionCta": {
      const cta = block as unknown as ConversionCtaContent & {
        withDocuments?: boolean | null;
      };

      return (
        <ConversionCta
          description={cta.description ?? ""}
          eyebrow={cta.eyebrow || undefined}
          placement={cta.placement || "page"}
          title={cta.title ?? ""}
          visual={
            cta.withDocuments ? (
              <ConversionCtaDocuments className="hidden lg:block" />
            ) : undefined
          }
        />
      );
    }
    case "pageHero": {
      const hero = block as unknown as PageHeroContent;
      const picture = heroScreens[hero.visual ?? ""];

      return (
        <PageHero
          description={hero.description ?? ""}
          eyebrow={hero.eyebrow ?? ""}
          highlight={hero.highlight || undefined}
          primaryAction={
            heroActions(hero.primaryLabel, hero.primaryHref) ?? {
              href: "/sign-up",
              label: "Try for free",
            }
          }
          secondaryAction={heroActions(hero.secondaryLabel, hero.secondaryHref)}
          title={hero.title ?? ""}
          visual={
            picture ? (
              <DeviceBrowser
                alt={picture.screen.alt}
                height={picture.screen.height}
                priority
                sizes="(min-width: 1024px) 50vw, 90vw"
                src={picture.screen.src}
                url={picture.url}
                width={picture.screen.width}
              />
            ) : undefined
          }
        />
      );
    }
    case "audienceBenefits": {
      const content = block as unknown as AudienceBenefitsContent;

      return (
        <AudienceBenefits
          benefits={(content.benefits ?? []).map((benefit) => ({
            accent: benefit?.accent || "bg-play-teal",
            description: benefit?.description ?? "",
            icon: iconFor(benefit?.icon),
            title: benefit?.title ?? "",
          }))}
          description={content.description ?? ""}
          eyebrow={content.eyebrow ?? ""}
          highlight={content.highlight ?? ""}
          title={content.title ?? ""}
        />
      );
    }
    case "useCases": {
      const content = block as unknown as UseCasesContent;

      return (
        <UseCases
          description={content.description ?? ""}
          eyebrow={content.eyebrow || undefined}
          highlight={content.highlight ?? ""}
          id={content.id || undefined}
          items={(content.items ?? []).map((item) => ({
            accent: item?.accent || "bg-play-teal",
            description: item?.description ?? "",
            href: item?.href || undefined,
            icon: iconFor(item?.icon),
            linkLabel: item?.linkLabel || undefined,
            tag: item?.tag ?? "",
            templateId: item?.templateId || "classic-invoice",
            title: item?.title ?? "",
            // A CV card shows the same sample student, like the rest of the site.
            values: item?.templateId?.endsWith("-cv")
              ? studentCvValues
              : undefined,
          }))}
          title={content.title ?? ""}
        />
      );
    }
    case "featureList": {
      const content = block as unknown as FeatureListContent;
      const features = (content.features ?? []).filter(
        (feature) =>
          feature?.id &&
          featureDetails[feature.id] &&
          (feature.id !== "sharing" || documentSharingEnabled),
      );

      return (
        <>
          {features.map((feature, index) => {
            const base = featureDetails[feature?.id ?? ""];
            const bullets = (feature?.bullets ?? []).filter(
              (bullet): bullet is string => Boolean(bullet),
            );
            const details = {
              ...base,
              ...clean({
                description: feature?.description,
                title: feature?.title,
              }),
              bullets: bullets.length > 0 ? bullets : base.bullets,
              cta: withContent(base.cta, {
                href: feature?.ctaHref,
                label: feature?.ctaLabel,
              }),
            };

            return (
              <FeatureSection
                details={details}
                id={feature?.id ?? ""}
                key={feature?.id}
                reverse={index % 2 === 1}
              />
            );
          })}
        </>
      );
    }
    default:
      return null;
  }
};
