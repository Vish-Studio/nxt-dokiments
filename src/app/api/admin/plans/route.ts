import { revalidateTag } from "next/cache";

import { parseBody } from "@/lib/api/validate";
import { withSuperadmin } from "@/lib/api/with-superadmin";
import {
  getPlanCatalog,
  PLANS_CACHE_TAG,
  savePlanCatalog,
} from "@/lib/firebase/server-plans";
import { SavePlanCatalogSchema } from "@/lib/subscription/plan-schema";

/**
 * `GET /api/admin/plans`
 *
 * Every plan card, hidden ones included, in display order, for the admin Plans
 * page. Before the first save these are the plans in code.
 *
 * @returns `{ catalog: { plans: PlanPricing[], updateTime: string | null, isDefault: boolean } }`.
 * @returns `{ error: string }` with status `401` when no session is present.
 * @returns `{ error: string }` with status `404` for anyone but a superadmin.
 * @returns `{ error: string }` with status `503` when Firestore could not be reached.
 */
export const GET = withSuperadmin(async (_request, _context, session) =>
  Response.json({ catalog: await getPlanCatalog(session.idToken) }),
);

/**
 * `PUT /api/admin/plans`
 *
 * Saves the whole list (`SavePlanCatalogSchema`): editing, adding, hiding,
 * reordering and deleting a plan are all one save. Free, Silver and Gold must
 * stay in the list. The website and Subscription page show the change on their
 * next visit, because the save clears their cached read.
 *
 * @returns `{ catalog: PlanCatalog }` as stored.
 * @returns `{ error: string }` with status `400` for an invalid body, such as a missing core plan.
 * @returns `{ error: string }` with status `401` when no session is present.
 * @returns `{ error: string }` with status `404` for anyone but a superadmin.
 * @returns `{ error: string }` with status `409` when someone saved since the list was read.
 * @returns `{ error: string }` with status `503` when Firestore could not be reached.
 */
export const PUT = withSuperadmin(async (request, _context, session) => {
  const { plans, updateTime } = await parseBody(request, SavePlanCatalogSchema);
  const catalog = await savePlanCatalog(
    plans,
    updateTime,
    session.user.uid,
    session.idToken,
  );

  revalidateTag(PLANS_CACHE_TAG, { expire: 0 });

  return Response.json({ catalog });
});
