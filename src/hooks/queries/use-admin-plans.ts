import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  ADMIN_STALE_MS,
  fetchAdmin,
  writeAdmin,
} from "@/hooks/queries/admin-fetch";
import { queryKeys } from "@/lib/query/keys";
import type { PlanCatalog } from "@/lib/subscription/plan-catalog";
import type { PlanPricing } from "@/lib/subscription/plans";

/** Every plan card, hidden ones included, for the admin Plans page and editor. */
export const useAdminPlansQuery = () =>
  useQuery({
    queryFn: () =>
      fetchAdmin<PlanCatalog>(
        "/api/admin/plans",
        "catalog",
        "Unable to load plans.",
      ),
    queryKey: queryKeys.admin.plans(),
    refetchOnWindowFocus: false,
    staleTime: ADMIN_STALE_MS,
  });

/**
 * Saves the whole plan list. Pass the `updateTime` the list was read with, so
 * the server refuses the save (409) if someone else saved in between. On
 * success the cached list is replaced with what was stored.
 */
export const useSaveAdminPlansMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: { plans: PlanPricing[]; updateTime: string | null }) =>
      writeAdmin<PlanCatalog>(
        "/api/admin/plans",
        "PUT",
        input,
        "catalog",
        "Unable to save the plans.",
      ),
    onError: () => {
      // A conflict means the list is stale: fetch the current one.
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin.plans() });
    },
    onSuccess: (catalog) => {
      queryClient.setQueryData(queryKeys.admin.plans(), catalog);
    },
  });
};
