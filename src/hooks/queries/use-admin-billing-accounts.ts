import { useQuery } from "@tanstack/react-query";

import { ADMIN_STALE_MS, fetchAdmin } from "@/hooks/queries/admin-fetch";
import { queryKeys } from "@/lib/query/keys";
import type { AdminUserAccount } from "@/types/admin";

/**
 * Accounts on Silver or Gold, for the billing screens. Never loads the rest of
 * the user base.
 *
 * @param options.invoiced - Also include accounts that have an invoice on
 *   record, so the invoice history can name someone who has since left a paid
 *   plan. Costs one extra read per such account and re-reads the invoice records.
 */
export const useAdminBillingAccountsQuery = ({
  invoiced = false,
}: { invoiced?: boolean } = {}) =>
  useQuery({
    queryFn: () =>
      fetchAdmin<AdminUserAccount[]>(
        invoiced
          ? "/api/admin/billing-accounts?invoiced=true"
          : "/api/admin/billing-accounts",
        "accounts",
        "Unable to load subscribers.",
      ),
    queryKey: queryKeys.admin.billingAccounts(invoiced),
    refetchOnWindowFocus: false,
    staleTime: ADMIN_STALE_MS,
  });
