import "server-only";

import { unstable_cache } from "next/cache";

import { ApiError } from "@/lib/api/errors";
import { hasServerFirebaseConfig } from "@/lib/firebase/server-config";
import {
  createFirestoreDocument,
  type FirestoreDocument,
  type FirestoreFields,
  FirestorePermissionDeniedError,
  type FirestoreValue,
  getFirestoreDocument,
  patchFirestoreDocumentIfUnchanged,
  readArray,
  readBoolean,
  readMap,
  readString,
  toArrayValue,
  toBooleanValue,
  toMapValue,
  toStringValue,
  toTimestampValue,
} from "@/lib/firebase/server-firestore";
import {
  type PlanCatalog,
  visiblePlans,
} from "@/lib/subscription/plan-catalog";
import { PlanListSchema } from "@/lib/subscription/plan-schema";
import {
  defaultPricingPlans,
  type PlanPricing,
} from "@/lib/subscription/plans";

/**
 * The plan cards in Firestore: one document, `planCatalog/current`, holding the
 * whole ordered list, so a reorder or delete is one atomic write and the
 * website reads it with a single request. Anyone may read it (the website
 * shows it signed out); only a superadmin may write it (`firestore.rules`).
 *
 * Until the first save, and whenever the document can't be read or fails
 * validation, every surface shows {@link defaultPricingPlans}.
 */

/** Where the plan list is stored. */
export const PLAN_CATALOG_PATH = "planCatalog/current";

/** Cache tag on the website's read, cleared by every save. */
export const PLANS_CACHE_TAG = "subscription-plans";

/** How long the website may reuse its read, in seconds, if no save clears it. */
const PLANS_REVALIDATE_SECONDS = 300;

const toPlanValue = (plan: PlanPricing): FirestoreValue => {
  const fields: FirestoreFields = {
    description: toStringValue(plan.description),
    features: toArrayValue(plan.features.map(toStringValue)),
    hidden: toBooleanValue(Boolean(plan.hidden)),
    id: toStringValue(plan.id),
    name: toStringValue(plan.name),
    price: toStringValue(plan.price),
    variant: toStringValue(plan.variant),
  };

  // Optional text is left out rather than stored empty.
  for (const key of ["highlight", "period", "pricePrefix"] as const) {
    const value = plan[key];
    if (value) fields[key] = toStringValue(value);
  }

  return toMapValue(fields);
};

/** The document fields for a saved list. */
export const toPlanCatalogFields = (
  plans: PlanPricing[],
  uid: string,
): FirestoreFields => ({
  plans: toArrayValue(plans.map(toPlanValue)),
  updatedAt: toTimestampValue(),
  updatedBy: toStringValue(uid),
});

const fromPlanValue = (value: FirestoreValue) => {
  const fields = readMap(value);

  return {
    description: readString(fields.description),
    features: readArray(fields.features).map(readString),
    hidden: readBoolean(fields.hidden),
    highlight: readString(fields.highlight),
    id: readString(fields.id),
    name: readString(fields.name),
    period: readString(fields.period),
    price: readString(fields.price),
    pricePrefix: readString(fields.pricePrefix),
    variant: readString(fields.variant),
  };
};

/**
 * The stored list, or `null` when it is missing or fails validation (a
 * hand-edited or half-migrated document), so callers fall back to the defaults
 * instead of showing a broken card.
 */
export const readStoredPlans = (
  document: FirestoreDocument | null,
): PlanPricing[] | null => {
  if (!document?.fields) return null;

  const parsed = PlanListSchema.safeParse(
    readArray(document.fields.plans).map(fromPlanValue),
  );

  return parsed.success ? parsed.data : null;
};

/**
 * Every plan card, hidden ones included, for the admin Plans page.
 *
 * @param idToken - The superadmin's ID token.
 * @throws When Firestore can't be reached.
 */
export const getPlanCatalog = async (idToken: string): Promise<PlanCatalog> => {
  const document = await getFirestoreDocument(PLAN_CATALOG_PATH, idToken);
  const plans = readStoredPlans(document);

  return {
    isDefault: plans === null,
    plans: plans ?? defaultPricingPlans,
    updateTime: document?.updateTime ?? null,
  };
};

/**
 * Saves the whole list, but only if nobody saved since it was read.
 *
 * @param updateTime - From {@link getPlanCatalog}; `null` for the first save.
 * @returns The list as stored, with its new `updateTime`.
 * @throws `ApiError(409)` when the list changed since `updateTime`.
 */
export const savePlanCatalog = async (
  plans: PlanPricing[],
  updateTime: string | null,
  uid: string,
  idToken: string,
): Promise<PlanCatalog> => {
  const fields = toPlanCatalogFields(plans, uid);
  const document =
    updateTime === null
      ? await createFirestoreDocument(PLAN_CATALOG_PATH, fields, idToken)
      : await patchFirestoreDocumentIfUnchanged(
          PLAN_CATALOG_PATH,
          fields,
          idToken,
          Object.keys(fields),
          updateTime,
        );

  if (!document) {
    throw new ApiError(
      409,
      "Someone else changed the plans while you were editing. Reload to see their changes, then try again.",
    );
  }

  return {
    isDefault: false,
    plans,
    updateTime: document.updateTime ?? null,
  };
};

const readPublishedPlans = unstable_cache(
  async () => {
    try {
      return readStoredPlans(await getFirestoreDocument(PLAN_CATALOG_PATH));
    } catch (error) {
      // The rules refuse the read until the planCatalog rules are deployed.
      // That answer is as settled as "nothing saved yet", so it is cached like
      // one instead of costing every page view a failed request and a log.
      if (error instanceof FirestorePermissionDeniedError) {
        console.warn(
          "[plans] the rules refuse planCatalog/current; deploy firestore.rules. Showing the plans in code.",
        );
        return null;
      }
      throw error;
    }
  },
  [PLANS_CACHE_TAG],
  { revalidate: PLANS_REVALIDATE_SECONDS, tags: [PLANS_CACHE_TAG] },
);

/**
 * The plans customers see, in order, for the website and the Subscription
 * page. Read signed out, cached for a few minutes and cleared by every save.
 *
 * Never throws: without Firebase config (CI, Storybook builds) or when the
 * read fails, it answers {@link defaultPricingPlans}, so a pricing section is
 * never empty. A read the rules refuse (rules not deployed yet) is cached like
 * an empty one; any other failed read is not cached.
 */
export const getPublishedPlans = async (): Promise<PlanPricing[]> => {
  if (!hasServerFirebaseConfig()) return visiblePlans(defaultPricingPlans);

  try {
    return visiblePlans((await readPublishedPlans()) ?? defaultPricingPlans);
  } catch (error) {
    console.error("[plans] falling back to the plans in code", error);
    return visiblePlans(defaultPricingPlans);
  }
};
