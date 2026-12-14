import { isCorePlan, type PlanPricing } from "@/lib/subscription/plans";

/**
 * The plan cards as stored, read by the admin Plans page.
 *
 * - `plans`: every plan, hidden ones included, in display order.
 * - `updateTime`: when the list was last saved, passed back on save so a stale
 *   list is refused; `null` while the code defaults are in use.
 * - `isDefault`: `true` until a superadmin first saves, when `plans` are the
 *   code defaults.
 */
export interface PlanCatalog {
  isDefault: boolean;
  plans: PlanPricing[];
  updateTime: string | null;
}

/** The plans customers see: hidden ones left out, order kept. */
export const visiblePlans = (plans: PlanPricing[]) =>
  plans.filter((plan) => !plan.hidden);

/**
 * A new plan's ID from its name: a slug, with a number added when another plan
 * already uses it. Made once on creation and never changed afterwards.
 *
 * @example
 * makePlanId("Agency pack", ["free", "silver", "gold"]); // "agency-pack"
 * makePlanId("Gold", ["free", "silver", "gold"]); // "gold-2"
 */
export const makePlanId = (name: string, takenIds: string[]): string => {
  const base =
    name
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 32)
      .replace(/-+$/, "") || "plan";
  let id = base;

  for (let suffix = 2; takenIds.includes(id); suffix += 1) {
    id = `${base}-${suffix}`;
  }

  return id;
};

/** A blank package for the new-plan editor: grey, and sold by contacting us. */
export const createBlankPlan = (): PlanPricing => ({
  description: "",
  features: [],
  id: "",
  name: "",
  period: "/month incl. VAT",
  price: "",
  variant: "muted",
});

/** Replaces the plan with the same ID, or adds it at the end. */
export const upsertPlan = (
  plans: PlanPricing[],
  plan: PlanPricing,
): PlanPricing[] =>
  plans.some((item) => item.id === plan.id)
    ? plans.map((item) => (item.id === plan.id ? plan : item))
    : [...plans, plan];

/**
 * Removes a package. Free, Silver and Gold are refused, because the app's
 * limits depend on them: hide them instead.
 *
 * @throws When `id` is a core plan.
 */
export const removePlan = (plans: PlanPricing[], id: string): PlanPricing[] => {
  if (isCorePlan(id)) {
    throw new Error(
      "Free, Silver and Gold can't be deleted. Hide them instead.",
    );
  }

  return plans.filter((plan) => plan.id !== id);
};

/** Moves a plan one place earlier (`-1`) or later (`1`); out of range is a no-op. */
export const movePlan = (
  plans: PlanPricing[],
  id: string,
  direction: -1 | 1,
): PlanPricing[] => {
  const from = plans.findIndex((plan) => plan.id === id);
  const to = from + direction;

  if (from < 0 || to < 0 || to >= plans.length) return plans;

  const next = [...plans];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
};

/** Shows a hidden plan or hides a shown one. */
export const togglePlanHidden = (
  plans: PlanPricing[],
  id: string,
): PlanPricing[] =>
  plans.map((plan) =>
    plan.id === id ? { ...plan, hidden: !plan.hidden } : plan,
  );
