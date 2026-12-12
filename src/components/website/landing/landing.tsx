import { Confidence } from "@/components/website/confidence/confidence";
import { AudienceSplit } from "@/components/website/audience-split/audience-split";
import { ConversionCta } from "@/components/website/conversion-cta/conversion-cta";
import { ConversionCtaDocuments } from "@/components/website/conversion-cta-documents/conversion-cta-documents";
import { Faq } from "@/components/website/faq/faq";
import { FeatureTabs } from "@/components/website/feature-tabs/feature-tabs";
import { Hero } from "@/components/website/hero/hero";
import { MobileShowcase } from "@/components/website/mobile-showcase/mobile-showcase";
import { Pricing } from "@/components/website/pricing/pricing";
import { Testimonials } from "@/components/website/testimonials/testimonials";
import { WebsitePage } from "@/components/website/website-page/website-page";
import { Workflow } from "@/components/website/workflow/workflow";

export const Landing = () => {
  return (
    <WebsitePage className="landing">
      <Hero />
      <Workflow />
      <FeatureTabs />
      <Confidence />
      <AudienceSplit />
      <ConversionCta
        // className="bg-base-200!"
        description="Your saved templates, account role, and document drafts live behind sign-in, so you can pick up exactly where you left off."
        placement="mid"
        title="Already know which template you need? Sign in and keep moving."
        visual={<ConversionCtaDocuments className="hidden lg:block" />}
      />
      <MobileShowcase />
      <Testimonials />
      <Pricing />
      {/* <ConversionCta
        description="Start with your existing account or create one in seconds. Either path takes you to the same focused document workspace."
        eyebrow="Final step"
        placement="final"
        title="Get into Dokiments and create the document."
      /> */}
      <Faq />
    </WebsitePage>
  );
};
