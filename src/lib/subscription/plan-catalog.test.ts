import { describe, expect, it } from "vitest";

import {
  createBlankPlan,
  makePlanId,
  movePlan,
  removePlan,
  togglePlanHidden,
  upsertPlan,
  visiblePlans,
} from "./plan-catalog";
import { PlanListSchema, SavePlanCatalogSchema } from "./plan-schema";
import { defaultPricingPlans, sellsByContact } from "./plans";

const ids = (plans: { id: string }[]) => plans.map((plan) => plan.id);

describe("default plans", () => {
  it("pass their own validation", () => {
    expect(PlanListSchema.safeParse(defaultPricingPlans).success).toBe(true);
  });

  it("sell only the non-core plans by contact", () => {
    expect(
      defaultPricingPlans.filter(sellsByContact).map((plan) => plan.id),
    ).toEqual(["custom"]);
  });
});

describe("makePlanId", () => {
  it("slugs the name", () => {
    expect(makePlanId("Agency Pack!", [])).toBe("agency-pack");
  });

  it("numbers a taken ID", () => {
    expect(makePlanId("Gold", ["gold", "gold-2"])).toBe("gold-3");
  });

  it("falls back when the name has no letters", () => {
    expect(makePlanId("€€€", [])).toBe("plan");
  });
});

describe("list changes", () => {
  it("hides and shows a plan, and leaves hidden plans out for customers", () => {
    const hidden = togglePlanHidden(defaultPricingPlans, "silver");
    expect(ids(visiblePlans(hidden))).toEqual(["free", "gold", "custom"]);
    expect(ids(visiblePlans(togglePlanHidden(hidden, "silver")))).toEqual(
      ids(defaultPricingPlans),
    );
  });

  it("moves a plan and ignores moves past either end", () => {
    expect(ids(movePlan(defaultPricingPlans, "gold", -1))).toEqual([
      "free",
      "gold",
      "silver",
      "custom",
    ]);
    expect(movePlan(defaultPricingPlans, "free", -1)).toBe(defaultPricingPlans);
    expect(movePlan(defaultPricingPlans, "custom", 1)).toBe(
      defaultPricingPlans,
    );
  });

  it("edits a plan in place and adds a new one at the end", () => {
    const silver = { ...defaultPricingPlans[1], price: "$19" };
    expect(upsertPlan(defaultPricingPlans, silver)[1].price).toBe("$19");

    const added = { ...createBlankPlan(), id: "agency", name: "Agency" };
    expect(ids(upsertPlan(defaultPricingPlans, added)).at(-1)).toBe("agency");
  });

  it("deletes a package but refuses Free, Silver and Gold", () => {
    expect(ids(removePlan(defaultPricingPlans, "custom"))).toEqual([
      "free",
      "silver",
      "gold",
    ]);
    expect(() => removePlan(defaultPricingPlans, "gold")).toThrow(
      /can't be deleted/,
    );
  });
});

describe("SavePlanCatalogSchema", () => {
  const save = (plans: unknown) =>
    SavePlanCatalogSchema.safeParse({ plans, updateTime: null });

  it("refuses a list without a core plan", () => {
    expect(
      save(defaultPricingPlans.filter((p) => p.id !== "free")).success,
    ).toBe(false);
  });

  it("refuses two plans with one ID", () => {
    expect(save([...defaultPricingPlans, defaultPricingPlans[3]]).success).toBe(
      false,
    );
  });

  it("refuses an unsafe ID and an empty feature list", () => {
    const bad = { ...defaultPricingPlans[3], id: "../users" };
    expect(save([...defaultPricingPlans.slice(0, 3), bad]).success).toBe(false);

    const empty = { ...defaultPricingPlans[3], features: [] };
    expect(save([...defaultPricingPlans.slice(0, 3), empty]).success).toBe(
      false,
    );
  });

  it("trims text and drops empty optional fields", () => {
    const plan = {
      ...defaultPricingPlans[3],
      highlight: "  ",
      name: "  Custom  ",
    };
    const result = save([...defaultPricingPlans.slice(0, 3), plan]);
    expect(result.success && result.data.plans[3]).toMatchObject({
      highlight: undefined,
      name: "Custom",
    });
  });
});
