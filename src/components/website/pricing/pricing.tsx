import type { CSSProperties } from "react";

import { Carousel } from "@/components/commons/carousel/carousel";
import { PlanCard } from "@/components/commons/plan-card/plan-card";
import type { PlanCardAction } from "@/components/commons/plan-card/plan-card";
import { withContent } from "@/lib/cms/merge";
import type { PricingContent } from "@/lib/cms/types";
import { CONTACT_US_LABEL, pricingPlans } from "@/lib/subscription/plans";
import type { PlanId, PlanPricing } from "@/lib/subscription/plans";

/** One-line summary under each plan's price on this page. */
const planDescriptions: Record<PlanId, string> = {
  free: "For individuals getting started with reusable business documents.",
  silver: "For freelancers and small teams creating documents every week.",
  gold: "For businesses that need more control, consistency, and support.",
  custom: "For businesses that need more control, consistency, and support.",
};

/** The section's wording, used wherever the CMS leaves a field empty. */
const defaultHeading = {
  description:
    "Start free with Classic templates. Upgrade for more template styles and an unlimited template library, or contact us for a custom package.",
  title: "Start free, then upgrade when your document library grows.",
};

export interface PricingProps {
  /** The heading and intro from the CMS; the plans always come from code. */
  content?: PricingContent | null;
}

/** Contact plans get "Contact us"; every other plan sends visitors to sign up. */
const getAction = (plan: PlanPricing): PlanCardAction => {
  const analytics = {
    event: "cta_click" as const,
    params: { placement: `pricing_${plan.id}` },
  };

  // TODO(draft): "Contact us" has no destination yet.
  return plan.contactSales
    ? { analytics, label: CONTACT_US_LABEL }
    : {
        analytics,
        href: "/sign-up",
        label: plan.id === "free" ? "Try for free" : `Choose ${plan.name}`,
      };
};

/**
 * The homepage's pricing section (`#pricing`, linked as "Subscription" in the
 * header): one {@link PlanCard} per plan in {@link pricingPlans}, in a carousel
 * on phones and a single row from `lg`.
 */
export const Pricing = ({ content }: PricingProps) => {
  const heading = withContent(defaultHeading, content);

  return (
    <section
      className="bg-white px-5 py-24 sm:px-8 lg:px-10"
      id="pricing"
    >
      <div className="mx-auto max-w-8xl">
        <div className="max-w-3xl website-reveal">
          <h2 className="font-title text-4xl font-bold leading-tight text-nox-noir sm:text-5xl">
            {heading.title}
          </h2>
          <p className="mt-5 text-base leading-7 text-nox-noir/70">
            {heading.description}
          </p>
        </div>

        <Carousel
          ariaLabel="Pricing plans"
          className="mt-14"
        >
          {pricingPlans.map((plan, index) => (
            <div
              className="flex min-w-0 shrink-0 basis-[88%] sm:basis-[48%] lg:basis-0 lg:flex-1"
              key={plan.id}
            >
              <PlanCard
                action={getAction(plan)}
                className="website-reveal h-full w-full"
                description={planDescriptions[plan.id]}
                features={plan.features}
                highlight={plan.highlight}
                name={plan.name}
                period={plan.period}
                price={plan.price}
                pricePrefix={plan.pricePrefix}
                style={
                  { "--reveal-delay": `${index * 100}ms` } as CSSProperties
                }
                variant={plan.variant}
              />
            </div>
          ))}
        </Carousel>
      </div>
    </section>
  );
};
