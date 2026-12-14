import type { PlanCardVariant } from "@/components/commons/plan-card/plan-card";

/**
 * The plans tied to an account level of the same name ({@link UserRole}). The
 * app enforces their limits in code, so they can be edited and hidden but
 * never deleted, and their buttons lead to sign-up or an upgrade.
 */
export const corePlanIds = ["free", "silver", "gold"] as const;

/** One of the {@link corePlanIds}. */
export type CorePlanId = (typeof corePlanIds)[number];

/**
 * A plan's ID: a {@link CorePlanId}, or a lowercase slug (`custom`,
 * `agency-pack`) for a package sold by contacting us.
 */
export type PlanId = string;

/** One plan card, as stored and as every pricing surface shows it. */
export interface PlanPricing {
  /** One line under the price, shown on the website and in the dashboard. */
  description: string;
  /** What the package includes, one card line each, in display order. */
  features: string[];
  /** Left off the website and the Subscription page while `true`. */
  hidden?: boolean;
  /** Grey tag beside the name, e.g. "Most Popular" on the best-selling plan. */
  highlight?: string;
  id: PlanId;
  /** Display name on the card, e.g. "Silver". */
  name: string;
  /** Billing period after the price, e.g. "/mo". Omitted for free plans. */
  period?: string;
  /** Price as shown, currency symbol included, e.g. "$12". */
  price: string;
  /** Small text before the price, e.g. "Starting from" for a minimum price. */
  pricePrefix?: string;
  /** Card colour: white, noir, golden or grey. */
  variant: PlanCardVariant;
}

/** Whether `id` is one of the {@link corePlanIds}. */
export const isCorePlan = (id: string): id is CorePlanId =>
  (corePlanIds as readonly string[]).includes(id);

/**
 * Whether the plan is sold by contacting us rather than signing up: every
 * plan that is not a {@link CorePlanId}, since only those have an account
 * level to switch to. Its button reads {@link CONTACT_US_LABEL}.
 */
export const sellsByContact = (plan: Pick<PlanPricing, "id">) =>
  !isCorePlan(plan.id);

/** Button text for plans that {@link sellsByContact}. */
export const CONTACT_US_LABEL = "Contact us";

/**
 * The plan cards in code, in display order: what the website and the
 * Subscription page show until a superadmin saves plans in the admin portal
 * (`planCatalog/current`, see `docs/admin-portal.md`), and the fallback when
 * those can't be read.
 *
 * These lists are marketing copy: the limits the app enforces live in
 * `src/lib/market-place` (`getSavedTemplateLimit`) and
 * `src/lib/sharing/policy.ts`, and must be changed there to match.
 */
export const defaultPricingPlans: PlanPricing[] = [
  {
    description:
      "For individuals getting started with reusable business documents.",
    features: [
      "Browse free templates",
      "Save up to 2 templates",
      "Creation of up to 3 documents",
      "2 free shared documents",
      "2 free e-signs",
      "1 free CV creation",
    ],
    id: "free",
    name: "Free",
    price: "$0",
    variant: "default",
  },
  {
    description:
      "For freelancers and small teams creating documents every week.",
    features: [
      "Save up to 5 templates",
      "Creation of up to 30 documents",
      "15 free shared documents",
      "15 e-signs",
      "CV creation included",
      "Email support",
    ],
    highlight: "Most Popular",
    id: "silver",
    name: "Silver",
    period: "/month incl. VAT",
    price: "$15.99",
    variant: "accent",
  },
  {
    description:
      "For businesses that need more control, consistency, and support.",
    features: [
      "Unlimited template selection",
      "Unlimited document creation",
      "Unlimited shared documents",
      "Unlimited e-signs",
      "CV creation included",
      "One branding logo included",
      "Email and phone support",
      "Priority support",
    ],
    id: "gold",
    name: "Gold",
    period: "/month incl. VAT",
    price: "$52.99",
    variant: "featured",
  },
  {
    description:
      "For businesses that need a package built around how they work.",
    features: [
      "Everything in Gold",
      "MRA e-invoicing",
      "Branding logo on demand",
      "OCR for Documents",
      "Document dashboard",
    ],
    id: "custom",
    name: "Custom",
    period: "/month incl. VAT",
    price: "$100",
    pricePrefix: "Starting from",
    variant: "muted",
  },
];
