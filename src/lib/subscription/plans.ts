import type { PlanCardVariant } from "@/components/commons/plan-card/plan-card";

/**
 * The plans offered for sale. `free`, `silver` and `gold` match the
 * {@link UserRole} of the same name; `custom` is a package arranged by
 * contacting us and has no role of its own.
 */
export type PlanId = "free" | "silver" | "gold" | "custom";

/** What every pricing surface shows the same way for one plan. */
export interface PlanPricing {
  /**
   * Sold by contacting us rather than signing up, so its button reads
   * {@link CONTACT_US_LABEL} instead of a sign-in or choose action.
   */
  contactSales?: boolean;
  /** What the package includes, one card line each, in display order. */
  features: string[];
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

/** Button text for plans with {@link PlanPricing.contactSales}. */
export const CONTACT_US_LABEL = "Contact us";

/**
 * Names, prices, card colours and package contents for the website's pricing
 * section and the signed-in Subscription page, in display order. Kept in one
 * place so the two never disagree. Each surface keeps only its own one-line
 * description, keyed by {@link PlanId}.
 *
 * These lists are marketing copy: the limits the app enforces live in
 * `src/lib/market-place` (`getSavedTemplateLimit`) and
 * `src/lib/sharing/policy.ts`, and must be changed there to match.
 */
export const pricingPlans: PlanPricing[] = [
  {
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
    contactSales: true,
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
