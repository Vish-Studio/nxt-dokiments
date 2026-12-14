import type { PlanCardAction } from "@/components/commons/plan-card/plan-card";
import { PlanCardList } from "@/components/commons/plan-card-list/plan-card-list";
import { withContent } from "@/lib/cms/merge";
import type { PricingContent } from "@/lib/cms/types";
import { visiblePlans } from "@/lib/subscription/plan-catalog";
import {
  CONTACT_US_LABEL,
  defaultPricingPlans,
  type PlanPricing,
  sellsByContact,
} from "@/lib/subscription/plans";

/** The section's wording, used wherever the CMS leaves a field empty. */
const defaultHeading = {
  description:
    "Start free with Classic templates. Upgrade for more template styles and an unlimited template library, or contact us for a custom package.",
  title: "Start free, then upgrade when your document library grows.",
};

export interface PricingProps {
  /** The heading and intro from the CMS. */
  content?: PricingContent | null;
  /**
   * The visible plans, as saved in the admin portal (`getPublishedPlans`).
   * Defaults to the plans in code, for the CMS preview and stories.
   */
  plans?: PlanPricing[];
}

/** Contact plans get "Contact us"; every other plan sends visitors to sign up. */
const getAction = (plan: PlanPricing): PlanCardAction => {
  const analytics = {
    event: "cta_click" as const,
    params: { placement: `pricing_${plan.id}` },
  };

  // TODO(draft): "Contact us" has no destination yet.
  return sellsByContact(plan)
    ? { analytics, label: CONTACT_US_LABEL }
    : {
        analytics,
        href: "/sign-up",
        label: plan.id === "free" ? "Try for free" : `Choose ${plan.name}`,
      };
};

/**
 * The homepage's pricing section (`#pricing`, linked as "Subscription" in the
 * header): the shared {@link PlanCardList}, in a carousel on phones and a
 * single row from `lg`. Every button leads to sign-up, or "Contact us" for a
 * package.
 */
export const Pricing = ({
  content,
  plans = visiblePlans(defaultPricingPlans),
}: PricingProps) => {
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

        <PlanCardList
          actionFor={getAction}
          className="mt-14"
          layout="carousel"
          plans={plans}
          reveal
        />
      </div>
    </section>
  );
};
