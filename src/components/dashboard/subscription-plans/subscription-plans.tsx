"use client";

import { PlanCard } from "@/components/commons/plan-card/plan-card";
import type { PlanCardAction } from "@/components/commons/plan-card/plan-card";
import { CONTACT_US_LABEL, pricingPlans } from "@/lib/subscription/plans";
import type { PlanId, PlanPricing } from "@/lib/subscription/plans";
import { useAuthStore } from "@/stores/auth-store";
import type { UserRole } from "@/types/auth";

/** One-line summary under each plan's price on this page. */
const planDescriptions: Record<PlanId, string> = {
  free: "For individuals getting started with documents.",
  silver: "For freelancers and small teams reusing documents weekly.",
  gold: "For businesses that need control, sharing, and scale.",
  custom: "For businesses that need control, sharing, and scale.",
};

/** The current plan's button is disabled; contact plans read "Contact us". */
const getAction = (plan: PlanPricing, isCurrent: boolean): PlanCardAction => {
  if (isCurrent) {
    return { disabled: true, label: "Current plan" };
  }

  // TODO(draft): "Contact us" has no destination yet.
  return {
    label: plan.contactSales ? CONTACT_US_LABEL : `Choose ${plan.name}`,
  };
};

/**
 * The Subscription page's plan cards, from the same {@link pricingPlans} as the
 * website, with the signed-in user's plan marked "Current plan". Two columns
 * from `md` and four from `2xl`, so cards never squeeze beside the sidebar.
 */
export const SubscriptionPlans = () => {
  const user = useAuthStore((state) => state.user);
  const currentRole: UserRole = user?.role ?? "free";

  return (
    <section className="w-full">
      <div className="pb-4">
        <h3 className="font-title text-lg font-bold text-nox-noir">Plans</h3>
        <p className="mt-1 text-sm leading-6 text-nox-noir/60">
          Choose the plan that fits your workflow. Your current plan is
          highlighted below.
        </p>
      </div>

      <div className="mt-8 grid gap-4 md:grid-cols-2 2xl:grid-cols-4">
        {pricingPlans.map((plan) => {
          const isCurrent = plan.id === currentRole;

          return (
            <PlanCard
              action={getAction(plan, isCurrent)}
              badge={isCurrent ? "Current plan" : undefined}
              description={planDescriptions[plan.id]}
              features={plan.features}
              key={plan.id}
              highlight={plan.highlight}
              name={plan.name}
              period={plan.period}
              price={plan.price}
              pricePrefix={plan.pricePrefix}
              variant={plan.variant}
            />
          );
        })}
      </div>
    </section>
  );
};
