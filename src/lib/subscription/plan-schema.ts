import { z } from "zod";

import { corePlanIds } from "@/lib/subscription/plans";

/** Longest values a plan card accepts, shared by the editor and the API. */
export const planLimits = {
  description: 160,
  feature: 80,
  features: 12,
  highlight: 24,
  name: 32,
  period: 32,
  plans: 12,
  price: 16,
  pricePrefix: 24,
} as const;

const text = (max: number) => z.string().trim().min(1).max(max);
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => value || undefined);

/** A plan ID: lowercase letters, digits and single hyphens, like `agency-pack`. */
export const PLAN_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** One plan card. Empty optional fields are dropped, so they never show as blanks. */
export const PlanSchema = z.object({
  description: text(planLimits.description),
  features: z.array(text(planLimits.feature)).min(1).max(planLimits.features),
  hidden: z.boolean().optional(),
  highlight: optionalText(planLimits.highlight),
  id: z.string().max(40).regex(PLAN_ID_PATTERN),
  name: text(planLimits.name),
  period: optionalText(planLimits.period),
  price: text(planLimits.price),
  pricePrefix: optionalText(planLimits.pricePrefix),
  variant: z.enum(["default", "featured", "accent", "muted"]),
});

/**
 * Every plan card in display order. IDs are unique, and Free, Silver and Gold
 * are always there: the app's limits depend on them, so they can be hidden but
 * not deleted.
 */
export const PlanListSchema = z
  .array(PlanSchema)
  .min(corePlanIds.length)
  .max(planLimits.plans)
  .refine(
    (plans) => new Set(plans.map((plan) => plan.id)).size === plans.length,
    { message: "Two plans can't share an ID." },
  )
  .refine(
    (plans) => corePlanIds.every((id) => plans.some((plan) => plan.id === id)),
    { message: "Free, Silver and Gold can't be deleted." },
  );

/**
 * The body of `PUT /api/admin/plans`: the whole list, plus the `updateTime` it
 * was read with (`null` while nothing has been saved yet), so a save made from
 * an out-of-date list is refused instead of undoing someone else's edit.
 */
export const SavePlanCatalogSchema = z.object({
  plans: PlanListSchema,
  updateTime: z.string().max(64).nullable(),
});

export type SavePlanCatalogInput = z.infer<typeof SavePlanCatalogSchema>;
