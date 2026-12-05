import { useQuery } from "@tanstack/react-query";

import { ADMIN_STALE_MS, fetchAdmin } from "@/hooks/queries/admin-fetch";
import { queryKeys } from "@/lib/query/keys";
import type { AdminAccountCounts } from "@/types/admin";

/**
 * Accounts per plan, paying accounts and sign-ups per week, for the Overview
 * and Plans pages. Numbers only: it never loads an account.
 */
export const useAdminAccountCountsQuery = () =>
  useQuery({
    queryFn: () =>
      fetchAdmin<AdminAccountCounts>(
        "/api/admin/account-counts",
        "counts",
        "Unable to load account counts.",
      ),
    queryKey: queryKeys.admin.accountCounts(),
    refetchOnWindowFocus: false,
    staleTime: ADMIN_STALE_MS,
  });
