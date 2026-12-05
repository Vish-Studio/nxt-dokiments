import { type InfiniteData, useInfiniteQuery } from "@tanstack/react-query";

import { ADMIN_STALE_MS, fetchAdmin } from "@/hooks/queries/admin-fetch";
import { queryKeys } from "@/lib/query/keys";
import type { AdminAuditPage } from "@/types/admin";

/**
 * The audit log, newest first, one page at a time. Call `fetchNextPage` to
 * load older entries while `hasNextPage` is true.
 */
export const useAdminAuditQuery = () =>
  useInfiniteQuery<
    AdminAuditPage,
    Error,
    InfiniteData<AdminAuditPage, number | undefined>,
    readonly string[],
    number | undefined
  >({
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    initialPageParam: undefined,
    queryFn: ({ pageParam }) =>
      fetchAdmin<AdminAuditPage>(
        pageParam === undefined
          ? "/api/admin/audit"
          : `/api/admin/audit?before=${pageParam}`,
        "page",
        "Unable to load the audit log.",
      ),
    queryKey: queryKeys.admin.audit(),
    refetchOnWindowFocus: false,
    staleTime: ADMIN_STALE_MS,
  });
