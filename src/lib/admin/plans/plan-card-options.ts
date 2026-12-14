import type { PlanCardVariant } from "@/components/commons/plan-card/plan-card";
import { isCorePlan, type PlanPricing } from "@/lib/subscription/plans";

/** The card colours an admin picks from, with the swatch class that draws each. */
export const planVariantOptions: {
  label: string;
  value: PlanCardVariant;
  visual: string;
}[] = [
  { label: "White", value: "default", visual: "bg-base-100" },
  { label: "Black", value: "accent", visual: "bg-nox-noir" },
  { label: "Golden", value: "featured", visual: "bg-golden-harvest" },
  { label: "Grey", value: "muted", visual: "bg-steel-mist" },
];

/** What kind of plan this is, in the admin list: an account level or a contact package. */
export const describePlanKind = (plan: Pick<PlanPricing, "id">) =>
  isCorePlan(plan.id) ? "Account plan" : "Contact package";

/**
 * The button the plan shows customers on the website, for the admin preview:
 * sign-up for Free, "Choose …" for Silver and Gold, "Contact us" for packages.
 */
export const websiteActionLabel = (plan: Pick<PlanPricing, "id" | "name">) =>
  !isCorePlan(plan.id)
    ? "Contact us"
    : plan.id === "free"
      ? "Try for free"
      : `Choose ${plan.name || "plan"}`;
