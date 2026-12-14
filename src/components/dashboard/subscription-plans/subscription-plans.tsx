"use client";

import type { PlanCardAction } from "@/components/commons/plan-card/plan-card";
import { PlanCardList } from "@/components/commons/plan-card-list/plan-card-list";
import { visiblePlans } from "@/lib/subscription/plan-catalog";
import {
  CONTACT_US_LABEL,
  defaultPricingPlans,
  type PlanPricing,
  sellsByContact,
} from "@/lib/subscription/plans";
import { useAuthStore } from "@/stores/auth-store";
import type { UserRole } from "@/types/auth";

/** The current plan's button is disabled; contact plans read "Contact us". */
const getAction = (plan: PlanPricing, isCurrent: boolean): PlanCardAction => {
  if (isCurrent) {
    return { disabled: true, label: "Current plan" };
  }

  // TODO(draft): "Contact us" has no destination yet.
  return {
    label: sellsByContact(plan) ? CONTACT_US_LABEL : `Choose ${plan.name}`,
  };
};

/**
 * The Subscription page's plan cards: the same {@link PlanCardList} as the
 * website, with the signed-in user's plan marked "Current plan".
 */
export interface SubscriptionPlansProps {
  /**
   * The visible plans, as saved in the admin portal (`getPublishedPlans`).
   * Defaults to the plans in code.
   */
  plans?: PlanPricing[];
}

export const SubscriptionPlans = ({
  plans = visiblePlans(defaultPricingPlans),
}: SubscriptionPlansProps) => {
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

      <PlanCardList
        actionFor={(plan) => getAction(plan, plan.id === currentRole)}
        badgeFor={(plan) =>
          plan.id === currentRole ? "Current plan" : undefined
        }
        className="mt-8"
        plans={plans}
      />
    </section>
  );
};
